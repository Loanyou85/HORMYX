/** Stripe Customer Portal : gérer le paiement, résilier. */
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
    const portal = await stripe.billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: `${env("SITE_URL")}/app`,
      locale: "fr",
    });
    return json(req, { url: portal.url });
  } catch (e) {
    console.error("create-portal-session", diagnose(e), e);
    return json(req, { error: "Portail indisponible", code: diagnose(e) }, 500);
  }
});
