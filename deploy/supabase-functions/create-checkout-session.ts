// @ts-nocheck
// create-checkout-session : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/create-checkout-session. Ne pas modifier ici.
// supabase/functions/_shared/clients.ts
import Stripe from "npm:stripe@23";
import { createClient } from "npm:@supabase/supabase-js@2";

// supabase/functions/_shared/http.ts
var withWww = (o) => {
  try {
    const u = new URL(o);
    const host = u.host.startsWith("www.") ? u.host.slice(4) : `www.${u.host}`;
    return [
      u.origin,
      `${u.protocol}//${host}`
    ];
  } catch {
    return [];
  }
};
var allowed = [
  Deno.env.get("ALLOWED_ORIGINS") ?? "",
  Deno.env.get("SITE_URL") ?? ""
].join(",").split(",").map((s) => s.trim()).filter(Boolean).flatMap(withWww);
function corsHeaders(req) {
  const origin = req.headers.get("origin") ?? "";
  const allow = allowed.length === 0 || allowed.includes(origin) ? origin || "*" : allowed[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin"
  };
}
function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json"
    }
  });
}
function preflight(req) {
  return req.method === "OPTIONS" ? new Response("ok", {
    headers: corsHeaders(req)
  }) : null;
}
function env(name) {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}
function diagnose(e) {
  const err = e;
  const missing = err?.message?.match(/Variable d'environnement manquante : (\w+)/);
  if (missing) return `secret_manquant_${missing[1]}`;
  if (err?.type === "StripeAuthenticationError") return "stripe_cle_invalide";
  if (err?.type === "StripePermissionError") return "stripe_cle_sans_droit";
  if (err?.code === "resource_missing" && err.param?.includes("price")) return "stripe_prix_introuvable";
  if (err?.type?.startsWith("Stripe")) return `stripe_${err.code ?? err.type}`;
  return "erreur_serveur";
}

// supabase/functions/_shared/clients.ts
var stripeClient = null;
var stripe = new Proxy({}, {
  get(_target, prop) {
    stripeClient ??= new Stripe(env("STRIPE_SECRET_KEY"), {
      httpClient: Stripe.createFetchHttpClient()
    });
    return Reflect.get(stripeClient, prop);
  }
});
var serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? env("SUPABASE_SECRET_KEY");
var admin = createClient(env("SUPABASE_URL"), serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});
async function getUser(req) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

// supabase/functions/create-checkout-session/index.ts
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const body = await req.json().catch(() => ({}));
    if (body.renonciation !== true) return json(req, {
      error: "Renonciation au droit de r\xE9tractation requise"
    }, 400);
    const max = body.offre === "max";
    const user = await getUser(req);
    const site = env("SITE_URL");
    let customer;
    if (user) {
      const { data: active } = await admin.rpc("is_subscriber", {
        uid: user.id
      });
      if (active) return json(req, {
        alreadySubscribed: true
      });
      const { data } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
      customer = data?.stripe_customer_id;
    }
    const trialDays = max ? 0 : Number(Deno.env.get("STRIPE_TRIAL_DAYS") ?? 0);
    const offre = max ? "max" : "mensuel";
    const priceId = env(max ? "STRIPE_PRICE_ID_MAX" : "STRIPE_PRICE_ID");
    if (max) {
      const price = await stripe.prices.retrieve(priceId);
      if (price.unit_amount !== 3e4 || price.currency !== "eur" || price.recurring?.interval !== "day") {
        const vu = `${(price.unit_amount ?? 0) / 100}_${price.currency}_${price.recurring?.interval ?? "unique"}`;
        console.error("create-checkout-session : STRIPE_PRICE_ID_MAX ne pointe pas vers 300 \u20AC par jour", vu);
        return json(req, {
          error: "Offre Max mal configur\xE9e",
          code: `prix_max_incorrect_${vu}`
        }, 500);
      }
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price: priceId,
          quantity: 1
        }
      ],
      // Max : le coach vient à domicile, il faut l'adresse et un téléphone.
      ...max ? {
        billing_address_collection: "required",
        phone_number_collection: {
          enabled: true
        }
      } : {},
      success_url: `${site}/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/plan?paiement=annule`,
      locale: "fr",
      ...customer ? {
        customer
      } : user?.email ? {
        customer_email: user.email
      } : {},
      client_reference_id: user?.id,
      metadata: user ? {
        user_id: user.id,
        offre
      } : {
        offre
      },
      subscription_data: {
        metadata: user ? {
          user_id: user.id,
          offre
        } : {
          offre
        },
        ...trialDays > 0 ? {
          trial_period_days: trialDays
        } : {}
      },
      allow_promotion_codes: Deno.env.get("STRIPE_ALLOW_PROMO") === "true",
      custom_text: {
        submit: {
          message: max ? "HORMYX Max : pr\xE9l\xE8vement de 300 \u20AC aujourd'hui, puis chaque jour. R\xE9siliable \xE0 tout moment depuis votre profil. Nous vous contactons pour organiser la venue de votre coach." : trialDays > 0 ? `Essai gratuit de ${trialDays} jours, puis 12,99 \u20AC par mois. R\xE9siliable \xE0 tout moment depuis votre profil.` : "Pr\xE9l\xE8vement de 12,99 \u20AC aujourd'hui, puis chaque mois. R\xE9siliable \xE0 tout moment depuis votre profil."
        }
      }
    });
    await admin.from("checkout_consents").insert({
      user_id: user?.id ?? null,
      cgv_version: Deno.env.get("CGV_VERSION") ?? "2026-12",
      renonciation_retractation: true,
      stripe_session_id: session.id
    });
    return json(req, {
      url: session.url,
      offre
    });
  } catch (e) {
    console.error("create-checkout-session", diagnose(e), e);
    return json(req, {
      error: "Paiement momentan\xE9ment indisponible",
      code: diagnose(e)
    }, 500);
  }
});
