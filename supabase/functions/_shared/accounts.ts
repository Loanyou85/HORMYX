import type Stripe from "npm:stripe@23";
import { admin, stripe } from "./clients.ts";
import { env } from "./http.ts";
import { customerId, grantsAccess, isForProduct, subscriptionToRow, type StripeSubscriptionLike } from "./stripe-sync.ts";

/** Marqueur posé sur le client Stripe quand l'abonnée supprime son compte. */
export const DELETED_FLAG = "hormyx_deleted";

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
    await stripe.customers.update(stripeCustomerId, { metadata: { ...customer.metadata, user_id: userId, [DELETED_FLAG]: "" } });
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

let productId: string | null = null;
/** Produit Stripe HORMYX, déduit du prix en vente (STRIPE_PRICE_ID). */
async function hormyxProductId(): Promise<string> {
  if (!productId) {
    const { product } = await stripe.prices.retrieve(env("STRIPE_PRICE_ID"));
    productId = typeof product === "string" ? product : product.id;
  }
  return productId;
}

/** Relit l'abonnement chez Stripe ; null s'il appartient à un autre site du même compte Stripe. */
export async function retrieveOwnSubscription(subscriptionId: string): Promise<Stripe.Subscription | null> {
  const [sub, product] = await Promise.all([stripe.subscriptions.retrieve(subscriptionId), hormyxProductId()]);
  return isForProduct(sub as unknown as StripeSubscriptionLike, product) ? sub : null;
}

/**
 * Relit l'abonnement chez Stripe (source de vérité) et l'enregistre.
 * Renvoie null quand l'abonnement concerne un autre site, ou quand le compte a été supprimé et que l'abonnement ne donne plus
 * accès (les derniers événements Stripe arrivent après la suppression : on les ignore).
 */
export async function syncSubscription(subscriptionId: string) {
  const sub = await retrieveOwnSubscription(subscriptionId);
  if (!sub) return null;
  const cid = customerId(sub.customer as StripeSubscriptionLike["customer"]);
  const customer = (await stripe.customers.retrieve(cid)) as Stripe.Customer | Stripe.DeletedCustomer;
  const gone = ("deleted" in customer && customer.deleted) || Boolean((customer as Stripe.Customer).metadata?.[DELETED_FLAG]);
  if (gone && !grantsAccess({ status: sub.status, paused: Boolean(sub.pause_collection) })) return null;
  const { userId, created, email } = await ensureUserForCustomer(customerId(sub.customer as StripeSubscriptionLike["customer"]));
  const row = subscriptionToRow(sub as unknown as StripeSubscriptionLike, userId);
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "id" });
  if (error) throw error;
  return { row, userId, created, email };
}
