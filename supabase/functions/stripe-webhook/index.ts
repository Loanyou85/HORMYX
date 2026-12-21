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
import { capiPurchase } from "../_shared/tunnel.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

const FUNNEL_EVENTS: Record<string, string> = {
  "checkout.session.completed": "purchase",
  "customer.subscription.deleted": "subscription_cancelled",
};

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

/**
 * Achat confirmé par Stripe (source de vérité, pas le navigateur) :
 * 1. rattaché à la session anonyme du tunnel (source, variante) pour la page admin ;
 * 2. plus de relance pour cette adresse ;
 * 3. envoyé à Meta (API Conversions) si la visiteuse a accepté la publicité.
 * Rien ici ne doit faire échouer le webhook.
 */
async function onPurchase(session: Stripe.Checkout.Session) {
  const m = (session.metadata ?? {}) as Record<string, string>;
  const email = session.customer_details?.email ?? session.customer_email ?? null;
  if (m.sid) {
    await admin
      .rpc("log_event", {
        p_session: m.sid,
        p_event: "purchase",
        p_source: m.source ?? null,
        p_medium: m.medium ?? null,
        p_campaign: m.campaign ?? null,
        p_content: m.content ?? null,
        p_referrer: null,
        p_in_app: m.in_app ?? null,
        p_variant: m.variant ?? null,
      })
      .then(() => undefined, () => undefined);
  }
  const now = new Date().toISOString();
  if (email) await admin.from("leads").update({ converted_at: now }).eq("email", email.trim().toLowerCase()).is("converted_at", null).then(() => undefined, () => undefined);
  if (m.sid) await admin.from("leads").update({ converted_at: now }).eq("session_id", m.sid).is("converted_at", null).then(() => undefined, () => undefined);

  const pixel = Deno.env.get("META_PIXEL_ID");
  const token = Deno.env.get("META_CAPI_TOKEN");
  if (!pixel || !token) return;
  const payload = await capiPurchase({
    checkoutSessionId: session.id,
    created: session.created,
    amountTotal: session.amount_total,
    currency: session.currency,
    email,
    metadata: m,
    siteUrl: Deno.env.get("SITE_URL") ?? "https://hormyx.io",
  });
  if (!payload) return;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixel)}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [payload] }),
    });
    if (!res.ok) console.error("stripe-webhook: Meta CAPI", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("stripe-webhook: Meta CAPI", e);
  }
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
    const { data: seen } = await admin.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      const subId = subscriptionIdOf(event);
      if (subId) await syncSubscription(subId);
    }
    await admin.from("stripe_events").upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
    // Compteurs anonymes de la page admin (une seule fois par événement, sans bloquer le webhook).
    const counter = !seen && FUNNEL_EVENTS[event.type];
    if (counter) await admin.rpc("bump_funnel", { p_event: counter }).then(() => undefined, () => undefined);
    if (!seen && event.type === "checkout.session.completed") await onPurchase(event.data.object as Stripe.Checkout.Session);
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("stripe-webhook", event.type, e);
    // 500 => Stripe réessaiera automatiquement
    return new Response("Erreur de traitement", { status: 500 });
  }
});
