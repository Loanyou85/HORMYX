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

// supabase/functions/_shared/tunnel.ts
function parseVariants(raw) {
  const v = (raw ?? "A").split(",").map((x) => x.trim().toUpperCase()).filter((x) => x === "A" || x === "B");
  return v.length ? [
    ...new Set(v)
  ] : [
    "A"
  ];
}
var ESSAI_B = {
  jours: 7,
  centimes: 100
};
function resolveOffer(i) {
  const actives = parseVariants(i.offresEnv);
  const variant = (i.variant === "A" || i.variant === "B") && actives.includes(i.variant) ? i.variant : actives[0];
  if (i.formule === "annuel") {
    if (!i.annualPrice) throw new Error("Variable d'environnement manquante : STRIPE_PRICE_ID_ANNUEL");
    return {
      variant,
      formule: "annuel",
      lineItems: [
        {
          price: i.annualPrice,
          quantity: 1
        }
      ],
      trialDays: 0,
      message: "Pr\xE9l\xE8vement aujourd'hui pour un an, puis chaque ann\xE9e. R\xE9siliable \xE0 tout moment depuis votre profil."
    };
  }
  if (variant === "B") {
    return {
      variant,
      formule: "mensuel",
      lineItems: [
        {
          price: i.monthlyPrice,
          quantity: 1
        },
        // Facturé une fois, tout de suite, pendant que l'abonnement est en essai.
        {
          price_data: {
            currency: "eur",
            unit_amount: ESSAI_B.centimes,
            product_data: {
              name: `Essai ${ESSAI_B.jours} jours HORMYX`
            }
          },
          quantity: 1
        }
      ],
      trialDays: ESSAI_B.jours,
      message: `1 \u20AC aujourd'hui pour ${ESSAI_B.jours} jours d'essai, puis 12,99 \u20AC par mois. R\xE9siliable \xE0 tout moment depuis votre profil, sans frais pendant l'essai.`
    };
  }
  const trialDays = Math.max(0, Math.min(30, Number(i.trialDaysEnv ?? 0) || 0));
  return {
    variant,
    formule: "mensuel",
    lineItems: [
      {
        price: i.monthlyPrice,
        quantity: 1
      }
    ],
    trialDays,
    message: trialDays > 0 ? `Essai gratuit de ${trialDays} jours, puis 12,99 \u20AC par mois. R\xE9siliable \xE0 tout moment depuis votre profil.` : "Pr\xE9l\xE8vement de 12,99 \u20AC aujourd'hui, puis chaque mois. R\xE9siliable \xE0 tout moment depuis votre profil."
  };
}
var str = (v, n, re) => {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, n);
  return re && !re.test(s) ? "" : s;
};
function checkoutMetadata(ctx, offer) {
  const c = ctx && typeof ctx === "object" ? ctx : {};
  const ads = c.ads === true;
  const meta = {
    sid: str(c.sid, 36, /^[0-9a-f-]{36}$/i),
    variant: offer.variant,
    formule: offer.formule,
    source: str(c.source, 80),
    medium: str(c.medium, 80),
    campaign: str(c.campaign, 120),
    content: str(c.content, 120),
    in_app: [
      "instagram",
      "facebook",
      "tiktok"
    ].includes(c.in_app) ? c.in_app : "",
    ads: ads ? "1" : "",
    fbp: ads ? str(c.fbp, 120, /^fb\.\d\.\d+\.[\w-]+$/) : "",
    fbc: ads ? str(c.fbc, 300, /^fb\.\d\.\d+\.[\w-]+$/) : "",
    ua: ads ? str(c.ua, 400) : ""
  };
  return Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== ""));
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
    const offer = resolveOffer({
      variant: body.variant,
      formule: body.formule,
      offresEnv: Deno.env.get("OFFRES"),
      trialDaysEnv: Deno.env.get("STRIPE_TRIAL_DAYS"),
      monthlyPrice: env("STRIPE_PRICE_ID"),
      annualPrice: Deno.env.get("STRIPE_PRICE_ID_ANNUEL") || void 0
    });
    if (offer.formule === "annuel") {
      const price = await stripe.prices.retrieve(env("STRIPE_PRICE_ID_ANNUEL"));
      if (price.recurring?.interval !== "year") {
        return json(req, {
          error: "Formule annuelle mal configur\xE9e",
          code: `prix_annuel_incorrect_${price.recurring?.interval ?? "unique"}`
        }, 500);
      }
    }
    const tunnel = checkoutMetadata(body.tunnel, offer);
    const metadata = {
      ...tunnel,
      ...user ? {
        user_id: user.id
      } : {}
    };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: offer.lineItems,
      success_url: `${site}/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/plan?paiement=annule`,
      locale: "fr",
      ...customer ? {
        customer
      } : user?.email ? {
        customer_email: user.email
      } : {},
      client_reference_id: user?.id,
      metadata,
      subscription_data: {
        metadata: {
          ...user ? {
            user_id: user.id
          } : {},
          variant: offer.variant,
          formule: offer.formule
        },
        ...offer.trialDays > 0 ? {
          trial_period_days: offer.trialDays
        } : {}
      },
      allow_promotion_codes: Deno.env.get("STRIPE_ALLOW_PROMO") === "true",
      custom_text: {
        submit: {
          message: offer.message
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
      variant: offer.variant,
      formule: offer.formule
    });
  } catch (e) {
    console.error("create-checkout-session", diagnose(e), e);
    return json(req, {
      error: "Paiement momentan\xE9ment indisponible",
      code: diagnose(e)
    }, 500);
  }
});
