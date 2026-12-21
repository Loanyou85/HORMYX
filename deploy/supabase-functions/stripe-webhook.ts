// @ts-nocheck
// stripe-webhook : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/stripe-webhook. Ne pas modifier ici.
// supabase/functions/stripe-webhook/index.ts
import Stripe2 from "npm:stripe@23";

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
var ACTIVE_STATUSES = [
  "active",
  "trialing"
];
function grantsAccess(row) {
  return ACTIVE_STATUSES.includes(row.status) && !row.paused;
}
var SUBSCRIPTION_EVENTS = /* @__PURE__ */ new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed"
]);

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
async function syncSubscription(subscriptionId) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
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

// supabase/functions/_shared/tunnel.ts
var purchaseEventId = (checkoutSessionId) => `purchase_${checkoutSessionId}`;
async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [
    ...new Uint8Array(d)
  ].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function capiPurchase(p) {
  if (p.metadata.ads !== "1") return null;
  const user_data = {};
  if (p.email) user_data.em = [
    await sha256(p.email.trim().toLowerCase())
  ];
  if (p.metadata.fbp) user_data.fbp = p.metadata.fbp;
  if (p.metadata.fbc) user_data.fbc = p.metadata.fbc;
  if (p.metadata.ua) user_data.client_user_agent = p.metadata.ua;
  return {
    event_name: "Purchase",
    event_time: p.created,
    event_id: purchaseEventId(p.checkoutSessionId),
    action_source: "website",
    event_source_url: `${p.siteUrl.replace(/\/+$/, "")}/merci`,
    user_data,
    custom_data: {
      value: (p.amountTotal ?? 0) / 100,
      currency: (p.currency ?? "eur").toUpperCase()
    }
  };
}

// supabase/functions/stripe-webhook/index.ts
var cryptoProvider = Stripe2.createSubtleCryptoProvider();
var FUNNEL_EVENTS = {
  "checkout.session.completed": "purchase",
  "customer.subscription.deleted": "subscription_cancelled"
};
function subscriptionIdOf(event) {
  const obj = event.data.object;
  if (event.type.startsWith("customer.subscription.")) return obj.id;
  if (event.type === "checkout.session.completed") {
    const s = obj.subscription;
    return typeof s === "string" ? s : s?.id ?? null;
  }
  if (event.type.startsWith("invoice.")) {
    const parent = obj.parent;
    return parent?.subscription_details?.subscription ?? obj.subscription ?? null;
  }
  return null;
}
async function onPurchase(session) {
  const m = session.metadata ?? {};
  const email = session.customer_details?.email ?? session.customer_email ?? null;
  if (m.sid) {
    await admin.rpc("log_event", {
      p_session: m.sid,
      p_event: "purchase",
      p_source: m.source ?? null,
      p_medium: m.medium ?? null,
      p_campaign: m.campaign ?? null,
      p_content: m.content ?? null,
      p_referrer: null,
      p_in_app: m.in_app ?? null,
      p_variant: m.variant ?? null
    }).then(() => void 0, () => void 0);
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (email) await admin.from("leads").update({
    converted_at: now
  }).eq("email", email.trim().toLowerCase()).is("converted_at", null).then(() => void 0, () => void 0);
  if (m.sid) await admin.from("leads").update({
    converted_at: now
  }).eq("session_id", m.sid).is("converted_at", null).then(() => void 0, () => void 0);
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
    siteUrl: Deno.env.get("SITE_URL") ?? "https://hormyx.io"
  });
  if (!payload) return;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixel)}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        data: [
          payload
        ]
      })
    });
    if (!res.ok) console.error("stripe-webhook: Meta CAPI", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("stripe-webhook: Meta CAPI", e);
  }
}
Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", {
    status: 400
  });
  const body = await req.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, env("STRIPE_WEBHOOK_SECRET"), void 0, cryptoProvider);
  } catch {
    return new Response("Signature invalide", {
      status: 400
    });
  }
  try {
    const { data: seen } = await admin.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      const subId = subscriptionIdOf(event);
      if (subId) await syncSubscription(subId);
    }
    await admin.from("stripe_events").upsert({
      id: event.id,
      type: event.type
    }, {
      onConflict: "id",
      ignoreDuplicates: true
    });
    const counter = !seen && FUNNEL_EVENTS[event.type];
    if (counter) await admin.rpc("bump_funnel", {
      p_event: counter
    }).then(() => void 0, () => void 0);
    if (!seen && event.type === "checkout.session.completed") await onPurchase(event.data.object);
    return new Response(JSON.stringify({
      received: true
    }), {
      headers: {
        "Content-Type": "application/json"
      }
    });
  } catch (e) {
    console.error("stripe-webhook", event.type, e);
    return new Response("Erreur de traitement", {
      status: 500
    });
  }
});
