// @ts-nocheck
// email-preferences : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/email-preferences. Ne pas modifier ici.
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

// supabase/functions/_shared/retention.ts
var EMAIL_WINDOW = {
  from: 10 * 60,
  to: 20 * 60
};
var cleanSecret = (v) => (v ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();
var b64url = (buf) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function unsubscribeToken(secret, userId) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`desabonnement:${secret}`), {
    name: "HMAC",
    hash: "SHA-256"
  }, false, [
    "sign"
  ]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(userId)));
}
async function checkUnsubscribeToken(secret, userId, token) {
  const expected = await unsubscribeToken(secret, userId);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

// supabase/functions/email-preferences/index.ts
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, {
    error: "M\xE9thode non autoris\xE9e"
  }, 405);
  const q0 = new URL(req.url).searchParams;
  const leadBody = q0.get("lead") ? {} : await req.clone().json().catch(() => ({}));
  const lead = q0.get("lead") ?? (typeof leadBody.lead === "string" ? leadBody.lead : "");
  if (lead) {
    if (!/^[0-9a-f-]{36}$/i.test(lead)) return json(req, {
      error: "Lien invalide"
    }, 400);
    const { data, error: error2 } = await admin.rpc("lead_unsubscribe", {
      p_token: lead
    });
    if (error2) {
      console.error("email-preferences: lead", error2);
      return json(req, {
        error: "Enregistrement impossible"
      }, 500);
    }
    return data ? json(req, {
      ok: true
    }) : json(req, {
      error: "Lien invalide"
    }, 400);
  }
  const secret = cleanSecret(Deno.env.get("JOBS_SECRET"));
  if (!secret) return json(req, {
    error: "Service indisponible"
  }, 503);
  const q = new URL(req.url).searchParams;
  let u = q.get("u") ?? "";
  let t = q.get("t") ?? "";
  if (!u || !t) {
    const body = await req.json().catch(() => ({}));
    u = typeof body.u === "string" ? body.u : "";
    t = typeof body.t === "string" ? body.t : "";
  }
  if (!/^[0-9a-f-]{36}$/i.test(u) || !await checkUnsubscribeToken(secret, u, t)) {
    return json(req, {
      error: "Lien invalide"
    }, 400);
  }
  const { error } = await admin.from("profiles").update({
    emails_accompagnement: false
  }).eq("id", u);
  if (error) {
    console.error("email-preferences", error);
    return json(req, {
      error: "Enregistrement impossible"
    }, 500);
  }
  return json(req, {
    ok: true
  });
});
