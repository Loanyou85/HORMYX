// @ts-nocheck
// delete-account : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/delete-account. Ne pas modifier ici.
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

// supabase/functions/_shared/accounts.ts
var DELETED_FLAG = "hormyx_deleted";

// supabase/functions/delete-account/index.ts
var CANCELABLE = /* @__PURE__ */ new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "incomplete",
  "paused"
]);
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, {
    error: "Non connect\xE9e"
  }, 401);
  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== "SUPPRIMER") return json(req, {
    error: "Confirmation manquante"
  }, 400);
  try {
    const { data: customer } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (customer) {
      const cid = customer.stripe_customer_id;
      await stripe.customers.update(cid, {
        metadata: {
          [DELETED_FLAG]: (/* @__PURE__ */ new Date()).toISOString(),
          user_id: ""
        }
      });
      const subs = await stripe.subscriptions.list({
        customer: cid,
        status: "all",
        limit: 100
      });
      for (const sub of subs.data) {
        if (CANCELABLE.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
      }
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json(req, {
      deleted: true
    });
  } catch (e) {
    console.error("delete-account", e);
    return json(req, {
      error: "Suppression impossible pour le moment. R\xE9essayez ou contactez-nous."
    }, 500);
  }
});
