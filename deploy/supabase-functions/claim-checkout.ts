// @ts-nocheck
// claim-checkout : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/claim-checkout. Ne pas modifier ici.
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

// supabase/functions/_shared/stripe-sync.ts
var iso = (s) => s ? new Date(s * 1e3).toISOString() : null;
var customerId = (c) => typeof c === "string" ? c : c.id;
function subscriptionToRow(sub, userId) {
  const item = sub.items.data[0];
  return {
    id: sub.id,
    user_id: userId,
    stripe_customer_id: customerId(sub.customer),
    status: sub.status,
    price_id: item?.price?.id ?? null,
    // Depuis l'API 2025-03-31, la fin de période est portée par l'item.
    current_period_end: iso(item?.current_period_end ?? sub.current_period_end),
    cancel_at_period_end: sub.cancel_at_period_end,
    paused: Boolean(sub.pause_collection) || sub.status === "paused",
    canceled_at: iso(sub.canceled_at)
  };
}
function isForProduct(sub, productId2) {
  return sub.items.data.some((item) => {
    const product = item.price?.product;
    return (typeof product === "string" ? product : product?.id) === productId2;
  });
}
var ACTIVE_STATUSES = [
  "active",
  "trialing"
];
function grantsAccess(row) {
  return ACTIVE_STATUSES.includes(row.status) && !row.paused;
}
function canClaimCheckout(session, nowSec) {
  const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  return session.status === "complete" && paid && nowSec - session.created < 24 * 3600;
}

// supabase/functions/_shared/accounts.ts
var DELETED_FLAG = "hormyx_deleted";
async function ensureUserForCustomer(stripeCustomerId) {
  const { data: existing } = await admin.from("customers").select("user_id").eq("stripe_customer_id", stripeCustomerId).maybeSingle();
  const customer = await stripe.customers.retrieve(stripeCustomerId);
  const email = customer.email?.toLowerCase();
  if (existing) return {
    userId: existing.user_id,
    created: false,
    email: email ?? ""
  };
  if (!email) throw new Error(`Client Stripe sans email : ${stripeCustomerId}`);
  let userId = customer.metadata?.user_id;
  let created = false;
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true
    });
    if (data?.user) {
      userId = data.user.id;
      created = true;
    } else if (error && /already|registered|exists/i.test(error.message)) {
      userId = await findUserIdByEmail(email);
    } else {
      throw error ?? new Error("Cr\xE9ation du compte impossible");
    }
  }
  if (!userId) throw new Error(`Compte introuvable pour ${stripeCustomerId}`);
  await admin.from("customers").upsert({
    user_id: userId,
    stripe_customer_id: stripeCustomerId
  }, {
    onConflict: "user_id"
  });
  if (customer.metadata?.user_id !== userId) {
    await stripe.customers.update(stripeCustomerId, {
      metadata: {
        ...customer.metadata,
        user_id: userId,
        [DELETED_FLAG]: ""
      }
    });
  }
  return {
    userId,
    created,
    email
  };
}
async function findUserIdByEmail(email) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1e3
    });
    if (error) throw error;
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < 1e3) return void 0;
  }
  return void 0;
}
var productId = null;
async function hormyxProductId() {
  if (!productId) {
    const { product } = await stripe.prices.retrieve(env("STRIPE_PRICE_ID"));
    productId = typeof product === "string" ? product : product.id;
  }
  return productId;
}
async function retrieveOwnSubscription(subscriptionId) {
  const [sub, product] = await Promise.all([
    stripe.subscriptions.retrieve(subscriptionId),
    hormyxProductId()
  ]);
  return isForProduct(sub, product) ? sub : null;
}
async function syncSubscription(subscriptionId) {
  const sub = await retrieveOwnSubscription(subscriptionId);
  if (!sub) return null;
  const cid = customerId(sub.customer);
  const customer = await stripe.customers.retrieve(cid);
  const gone = "deleted" in customer && customer.deleted || Boolean(customer.metadata?.[DELETED_FLAG]);
  if (gone && !grantsAccess({
    status: sub.status,
    paused: Boolean(sub.pause_collection)
  })) return null;
  const { userId, created, email } = await ensureUserForCustomer(customerId(sub.customer));
  const row = subscriptionToRow(sub, userId);
  const { error } = await admin.from("subscriptions").upsert(row, {
    onConflict: "id"
  });
  if (error) throw error;
  return {
    row,
    userId,
    created,
    email
  };
}

// supabase/functions/claim-checkout/index.ts
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const { sessionId } = await req.json().catch(() => ({}));
    if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return json(req, {
      error: "Session invalide"
    }, 400);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!canClaimCheckout(session, Math.floor(Date.now() / 1e3)) || !session.subscription) {
      return json(req, {
        status: "pending"
      }, 202);
    }
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const synced = await syncSubscription(subId);
    if (!synced) return json(req, {
      error: "Ce compte a \xE9t\xE9 supprim\xE9"
    }, 410);
    const { row, userId, created, email } = synced;
    await admin.from("checkout_consents").update({
      user_id: userId
    }).eq("stripe_session_id", sessionId).is("user_id", null);
    const { error: claimError } = await admin.from("checkout_claims").insert({
      stripe_session_id: sessionId,
      user_id: userId
    });
    if (claimError) return json(req, {
      status: "already_claimed",
      email: maskEmail(email)
    });
    const { data: link, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email
    });
    if (error || !link.properties?.hashed_token) throw error ?? new Error("Lien de connexion indisponible");
    return json(req, {
      status: "ok",
      created,
      active: [
        "active",
        "trialing"
      ].includes(row.status),
      tokenHash: link.properties.hashed_token,
      value: (session.amount_total ?? 1299) / 100,
      currency: (session.currency ?? "eur").toUpperCase()
    });
  } catch (e) {
    console.error("claim-checkout", diagnose(e), e);
    return json(req, {
      error: "V\xE9rification du paiement impossible",
      code: diagnose(e)
    }, 500);
  }
});
function maskEmail(email) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"\u2022".repeat(Math.max(1, name.length - 2))}@${domain}`;
}
