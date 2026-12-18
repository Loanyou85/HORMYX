import type Stripe from "npm:stripe@23";
import { admin, stripe } from "./clients.ts";
import { customerId, subscriptionToRow, type StripeSubscriptionLike } from "./stripe-sync.ts";

/**
 * Retrouve (ou crée) le compte lié à un client Stripe.
 * Le paiement a lieu avant la création du compte : l'email saisi dans Stripe
 * Checkout devient l'identifiant du compte HORMYX.
 */
export async function ensureUserForCustomer(stripeCustomerId: string): Promise<{ userId: string; created: boolean; email: string }> {
  const { data: existing } = await admin.from("customers").select("user_id").eq("stripe_customer_id", stripeCustomerId).maybeSingle();
  const customer = (await stripe.customers.retrieve(stripeCustomerId)) as Stripe.Customer;
  const email = customer.email?.toLowerCase();
  if (existing) return { userId: existing.user_id, created: false, email: email ?? "" };
  if (!email) throw new Error(`Client Stripe sans email : ${stripeCustomerId}`);

  let userId: string | undefined = customer.metadata?.user_id;
  let created = false;
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (data?.user) {
      userId = data.user.id;
      created = true;
    } else if (error && /already|registered|exists/i.test(error.message)) {
      userId = await findUserIdByEmail(email);
    } else {
      throw error ?? new Error("Création du compte impossible");
    }
  }
  if (!userId) throw new Error(`Compte introuvable pour ${stripeCustomerId}`);

  await admin.from("customers").upsert({ user_id: userId, stripe_customer_id: stripeCustomerId }, { onConflict: "user_id" });
  if (customer.metadata?.user_id !== userId) {
    await stripe.customers.update(stripeCustomerId, { metadata: { ...customer.metadata, user_id: userId } });
  }
  return { userId, created, email };
}

async function findUserIdByEmail(email: string): Promise<string | undefined> {
  // Recherche paginée (l'API admin ne filtre pas par email).
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < 1000) return undefined;
  }
  return undefined;
}

/** Relit l'abonnement chez Stripe (source de vérité) et l'enregistre. */
export async function syncSubscription(subscriptionId: string) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const { userId, created, email } = await ensureUserForCustomer(customerId(sub.customer as StripeSubscriptionLike["customer"]));
  const row = subscriptionToRow(sub as unknown as StripeSubscriptionLike, userId);
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "id" });
  if (error) throw error;
  return { row, userId, created, email };
}
