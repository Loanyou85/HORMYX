// @ts-nocheck
// create-checkout-session : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/create-checkout-session. Ne pas modifier ici.
// supabase/functions/_shared/clients.ts
import Stripe from "npm:stripe@23";
import { createClient } from "npm:@supabase/supabase-js@2";

// supabase/functions/_shared/http.ts
var allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("SITE_URL") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
function corsHeaders(req) {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] ?? "",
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

// supabase/functions/_shared/clients.ts
var stripe = new Stripe(env("STRIPE_SECRET_KEY"), {
  httpClient: Stripe.createFetchHttpClient()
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
    const trialDays = Number(Deno.env.get("STRIPE_TRIAL_DAYS") ?? 0);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price: env("STRIPE_PRICE_ID"),
          quantity: 1
        }
      ],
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
        user_id: user.id
      } : {},
      subscription_data: {
        metadata: user ? {
          user_id: user.id
        } : {},
        ...trialDays > 0 ? {
          trial_period_days: trialDays
        } : {}
      },
      allow_promotion_codes: Deno.env.get("STRIPE_ALLOW_PROMO") === "true",
      custom_text: {
        submit: {
          message: trialDays > 0 ? `Essai gratuit de ${trialDays} jours, puis 12,99 \u20AC par mois. R\xE9siliable \xE0 tout moment depuis votre profil.` : "Pr\xE9l\xE8vement de 12,99 \u20AC aujourd'hui, puis chaque mois. R\xE9siliable \xE0 tout moment depuis votre profil."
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
      url: session.url
    });
  } catch (e) {
    console.error("create-checkout-session", e);
    return json(req, {
      error: "Paiement momentan\xE9ment indisponible"
    }, 500);
  }
});
