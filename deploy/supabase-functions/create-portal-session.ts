// @ts-nocheck
// create-portal-session : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/create-portal-session. Ne pas modifier ici.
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

// supabase/functions/create-portal-session/index.ts
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, {
    error: "Non connect\xE9e"
  }, 401);
  try {
    const { data } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (!data) return json(req, {
      error: "Aucun abonnement trouv\xE9"
    }, 404);
    const body = await req.json().catch(() => ({}));
    const site = env("SITE_URL");
    const base = {
      customer: data.stripe_customer_id,
      return_url: `${site}/app/profil`,
      locale: "fr"
    };
    if (body.flow === "cancel") {
      const { data: rows } = await admin.from("subscriptions").select("id").eq("user_id", user.id).in("status", [
        "active",
        "trialing"
      ]).order("created_at", {
        ascending: false
      }).limit(1);
      if (rows?.[0]) {
        try {
          const portal2 = await stripe.billingPortal.sessions.create({
            ...base,
            flow_data: {
              type: "subscription_cancel",
              subscription_cancel: {
                subscription: rows[0].id
              },
              after_completion: {
                type: "redirect",
                redirect: {
                  return_url: `${site}/app/profil?resiliation=1`
                }
              }
            }
          });
          return json(req, {
            url: portal2.url
          });
        } catch (e) {
          console.error("create-portal-session: flux de r\xE9siliation", diagnose(e));
        }
      }
    }
    const portal = await stripe.billingPortal.sessions.create(base);
    return json(req, {
      url: portal.url
    });
  } catch (e) {
    console.error("create-portal-session", diagnose(e), e);
    return json(req, {
      error: "Portail indisponible",
      code: diagnose(e)
    }, 500);
  }
});
