/**
 * Webhook Stripe → table subscriptions.
 * Chaque événement relit l'abonnement chez Stripe (source de vérité) : l'ordre
 * d'arrivée des événements n'a donc pas d'importance, et rejouer est sans effet.
 */
import Stripe from "npm:stripe@23";
import { syncSubscription } from "../_shared/accounts.ts";
import { admin, stripe } from "../_shared/clients.ts";
import { env } from "../_shared/http.ts";
import { SUBSCRIPTION_EVENTS } from "../_shared/stripe-sync.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

function subscriptionIdOf(event: Stripe.Event): string | null {
  const obj = event.data.object as unknown as Record<string, unknown>;
  if (event.type.startsWith("customer.subscription.")) return obj.id as string;
  if (event.type === "checkout.session.completed") {
    const s = obj.subscription;
    return typeof s === "string" ? s : (s as { id?: string } | null)?.id ?? null;
  }
  if (event.type.startsWith("invoice.")) {
    // API récente : invoice.parent.subscription_details.subscription ; ancienne : invoice.subscription
    const parent = obj.parent as { subscription_details?: { subscription?: string } } | undefined;
    return parent?.subscription_details?.subscription ?? (obj.subscription as string | undefined) ?? null;
  }
  return null;
}

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", { status: 400 });
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, env("STRIPE_WEBHOOK_SECRET"), undefined, cryptoProvider);
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }

  try {
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      const subId = subscriptionIdOf(event);
      if (subId) await syncSubscription(subId);
    }
    await admin.from("stripe_events").upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("stripe-webhook", event.type, e);
    // 500 => Stripe réessaiera automatiquement
    return new Response("Erreur de traitement", { status: 500 });
  }
});
