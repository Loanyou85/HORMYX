/**
 * Crée la session Stripe Checkout.
 * Appelable SANS compte : le tunnel va du questionnaire au paiement sans
 * étape d'inscription (le compte est créé après paiement avec l'email Stripe).
 * Si l'utilisatrice est connectée (réabonnement), son client Stripe est réutilisé.
 *
 * Offre : variante A ou B (test A/B, voir _shared/tunnel.ts) ou formule annuelle.
 * Le prix est toujours choisi ici, jamais envoyé par le navigateur.
 */
import { admin, getUser, stripe } from "../_shared/clients.ts";
import { diagnose, env, json, preflight } from "../_shared/http.ts";
import { checkoutMetadata, resolveOffer } from "../_shared/tunnel.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const body = await req.json().catch(() => ({}));
    if (body.renonciation !== true) return json(req, { error: "Renonciation au droit de rétractation requise" }, 400);

    const user = await getUser(req);
    const site = env("SITE_URL");
    let customer: string | undefined;
    if (user) {
      const { data: active } = await admin.rpc("is_subscriber", { uid: user.id });
      if (active) return json(req, { alreadySubscribed: true });
      const { data } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
      customer = data?.stripe_customer_id;
    }

    const offer = resolveOffer({
      variant: body.variant,
      formule: body.formule,
      offresEnv: Deno.env.get("OFFRES"),
      trialDaysEnv: Deno.env.get("STRIPE_TRIAL_DAYS"),
      monthlyPrice: env("STRIPE_PRICE_ID"),
      annualPrice: Deno.env.get("STRIPE_PRICE_ID_ANNUEL") || undefined,
    });
    // Garde-fou : la formule annuelle ne part jamais vers un prix qui n'est pas annuel.
    if (offer.formule === "annuel") {
      const price = await stripe.prices.retrieve(env("STRIPE_PRICE_ID_ANNUEL"));
      if (price.recurring?.interval !== "year") {
        return json(req, { error: "Formule annuelle mal configurée", code: `prix_annuel_incorrect_${price.recurring?.interval ?? "unique"}` }, 500);
      }
    }
    const tunnel = checkoutMetadata(body.tunnel, offer);
    const metadata = { ...tunnel, ...(user ? { user_id: user.id } : {}) };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: offer.lineItems,
      success_url: `${site}/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/plan?paiement=annule`,
      locale: "fr",
      ...(customer ? { customer } : user?.email ? { customer_email: user.email } : {}),
      client_reference_id: user?.id,
      metadata,
      subscription_data: {
        metadata: { ...(user ? { user_id: user.id } : {}), variant: offer.variant, formule: offer.formule },
        ...(offer.trialDays > 0 ? { trial_period_days: offer.trialDays } : {}),
      },
      allow_promotion_codes: Deno.env.get("STRIPE_ALLOW_PROMO") === "true",
      custom_text: { submit: { message: offer.message } },
    });

    // Preuve de l'acceptation des CGV et de la renonciation (art. L221-28 13° C. conso).
    await admin.from("checkout_consents").insert({
      user_id: user?.id ?? null,
      cgv_version: Deno.env.get("CGV_VERSION") ?? "2026-12",
      renonciation_retractation: true,
      stripe_session_id: session.id,
    });

    return json(req, { url: session.url, variant: offer.variant, formule: offer.formule });
  } catch (e) {
    console.error("create-checkout-session", diagnose(e), e);
    return json(req, { error: "Paiement momentanément indisponible", code: diagnose(e) }, 500);
  }
});
