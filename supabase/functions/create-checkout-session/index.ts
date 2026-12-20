/**
 * Crée la session Stripe Checkout : abonnement mensuel, ou offre Max
 * (programme + coach personnel à domicile, facturée chaque jour).
 * Le prix est choisi ici à partir du nom de l'offre : jamais un identifiant envoyé par le navigateur.
 * Appelable SANS compte : le tunnel va du questionnaire au paiement sans
 * étape d'inscription (le compte est créé après paiement avec l'email Stripe).
 * Si l'utilisatrice est connectée (réabonnement), son client Stripe est réutilisé.
 */
import { admin, getUser, stripe } from "../_shared/clients.ts";
import { diagnose, env, json, preflight } from "../_shared/http.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const body = await req.json().catch(() => ({}));
    if (body.renonciation !== true) return json(req, { error: "Renonciation au droit de rétractation requise" }, 400);
    const max = body.offre === "max";

    const user = await getUser(req);
    const site = env("SITE_URL");
    let customer: string | undefined;
    if (user) {
      const { data: active } = await admin.rpc("is_subscriber", { uid: user.id });
      if (active) return json(req, { alreadySubscribed: true });
      const { data } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
      customer = data?.stripe_customer_id;
    }

    const trialDays = max ? 0 : Number(Deno.env.get("STRIPE_TRIAL_DAYS") ?? 0);
    const offre = max ? "max" : "mensuel";
    const priceId = env(max ? "STRIPE_PRICE_ID_MAX" : "STRIPE_PRICE_ID");

    // Garde-fou : l'offre Max ne part jamais vers un autre prix que 300 € par jour.
    if (max) {
      const price = await stripe.prices.retrieve(priceId);
      if (price.unit_amount !== 30000 || price.currency !== "eur" || price.recurring?.interval !== "day") {
        const vu = `${(price.unit_amount ?? 0) / 100}_${price.currency}_${price.recurring?.interval ?? "unique"}`;
        console.error("create-checkout-session : STRIPE_PRICE_ID_MAX ne pointe pas vers 300 € par jour", vu);
        return json(req, { error: "Offre Max mal configurée", code: `prix_max_incorrect_${vu}` }, 500);
      }
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      // Max : le coach vient à domicile, il faut l'adresse et un téléphone.
      ...(max ? { billing_address_collection: "required" as const, phone_number_collection: { enabled: true } } : {}),
      success_url: `${site}/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/plan?paiement=annule`,
      locale: "fr",
      ...(customer ? { customer } : user?.email ? { customer_email: user.email } : {}),
      client_reference_id: user?.id,
      metadata: user ? { user_id: user.id, offre } : { offre },
      subscription_data: {
        metadata: user ? { user_id: user.id, offre } : { offre },
        ...(trialDays > 0 ? { trial_period_days: trialDays } : {}),
      },
      allow_promotion_codes: Deno.env.get("STRIPE_ALLOW_PROMO") === "true",
      custom_text: {
        submit: {
          message: max
            ? "HORMYX Max : prélèvement de 300 € aujourd'hui, puis chaque jour. Résiliable à tout moment depuis votre profil. Nous vous contactons pour organiser la venue de votre coach."
            : trialDays > 0
              ? `Essai gratuit de ${trialDays} jours, puis 12,99 € par mois. Résiliable à tout moment depuis votre profil.`
              : "Prélèvement de 12,99 € aujourd'hui, puis chaque mois. Résiliable à tout moment depuis votre profil.",
        },
      },
    });

    // Preuve de l'acceptation des CGV et de la renonciation (art. L221-28 13° C. conso).
    await admin.from("checkout_consents").insert({
      user_id: user?.id ?? null,
      cgv_version: Deno.env.get("CGV_VERSION") ?? "2026-12",
      renonciation_retractation: true,
      stripe_session_id: session.id,
    });

    return json(req, { url: session.url, offre });
  } catch (e) {
    console.error("create-checkout-session", diagnose(e), e);
    return json(req, { error: "Paiement momentanément indisponible", code: diagnose(e) }, 500);
  }
});
