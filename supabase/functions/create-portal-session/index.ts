/** Stripe Customer Portal : gérer le paiement, résilier ({ flow: "cancel" } ouvre directement la résiliation). */
import { admin, getUser, stripe } from "../_shared/clients.ts";
import { diagnose, env, json, preflight } from "../_shared/http.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);
  try {
    const { data } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (!data) return json(req, { error: "Aucun abonnement trouvé" }, 404);
    const body = await req.json().catch(() => ({}));
    const site = env("SITE_URL");
    const base = { customer: data.stripe_customer_id, return_url: `${site}/app/profil`, locale: "fr" as const };
    // « Continuer vers la résiliation » : ouvre directement l'écran de résiliation du portail.
    if (body.flow === "cancel") {
      const { data: rows } = await admin
        .from("subscriptions")
        .select("id")
        .eq("user_id", user.id)
        .in("status", ["active", "trialing"])
        .order("created_at", { ascending: false })
        .limit(1);
      if (rows?.[0]) {
        try {
          const portal = await stripe.billingPortal.sessions.create({
            ...base,
            flow_data: {
              type: "subscription_cancel",
              subscription_cancel: { subscription: rows[0].id },
              after_completion: { type: "redirect", redirect: { return_url: `${site}/app/profil?resiliation=1` } },
            },
          });
          return json(req, { url: portal.url });
        } catch (e) {
          // Résiliation non activée dans le portail : on ouvre le portail normal.
          console.error("create-portal-session: flux de résiliation", diagnose(e));
        }
      }
    }
    const portal = await stripe.billingPortal.sessions.create(base);
    return json(req, { url: portal.url });
  } catch (e) {
    console.error("create-portal-session", diagnose(e), e);
    return json(req, { error: "Portail indisponible", code: diagnose(e) }, 500);
  }
});
