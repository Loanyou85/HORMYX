/**
 * Suppression du compte (RGPD, droit à l'effacement).
 * 1. Résilie immédiatement les abonnements Stripe (plus aucun prélèvement).
 * 2. Marque le client Stripe comme supprimé : les derniers webhooks seront ignorés.
 *    Les factures restent chez Stripe (obligation comptable).
 * 3. Supprime l'utilisatrice : toutes ses données (bilan, plan, séances,
 *    check-ins, repas, consentements) partent en cascade.
 */
import { DELETED_FLAG } from "../_shared/accounts.ts";
import { admin, getUser, stripe } from "../_shared/clients.ts";
import { diagnose, json, preflight } from "../_shared/http.ts";

const CANCELABLE = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);

  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== "SUPPRIMER") return json(req, { error: "Confirmation manquante" }, 400);

  try {
    const { data: customer } = await admin.from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (customer) {
      const cid = customer.stripe_customer_id;
      // Marqué AVANT la résiliation : l'événement « abonnement supprimé » sera ignoré.
      await stripe.customers.update(cid, { metadata: { [DELETED_FLAG]: new Date().toISOString(), user_id: "" } });
      const subs = await stripe.subscriptions.list({ customer: cid, status: "all", limit: 100 });
      for (const sub of subs.data) {
        if (CANCELABLE.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
      }
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json(req, { deleted: true });
  } catch (e) {
    console.error("delete-account", diagnose(e), e);
    return json(req, { error: "Suppression impossible pour le moment. Réessayez ou contactez-nous.", code: diagnose(e) }, 500);
  }
});
