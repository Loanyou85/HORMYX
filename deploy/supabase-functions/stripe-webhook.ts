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
    let own = false;
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      const subId = subscriptionIdOf(event);
      own = Boolean(subId && await retrieveOwnSubscription(subId));
      if (subId && own) await syncSubscription(subId);
    }
    await admin.from("stripe_events").upsert({
      id: event.id,
      type: event.type
    }, {
      onConflict: "id",
      ignoreDuplicates: true
    });
    const counter = own && !seen && FUNNEL_EVENTS[event.type];
    if (counter) await admin.rpc("bump_funnel", {
      p_event: counter
    }).then(() => void 0, () => void 0);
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
