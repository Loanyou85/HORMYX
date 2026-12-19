/**
 * « Avant de partir » : mettre l'abonnement en pause 1 mois au lieu de résilier (Stripe pause_collection),
 * le reprendre plus tôt, ou connaître la date de reprise.
 * Corps : { action: "pause" | "resume" | "status" }.
 * Pendant la pause : aucun prélèvement, l'accès à l'app est suspendu, toutes les données sont conservées.
 */
import { syncSubscription } from "../_shared/accounts.ts";
import { admin, getUser, stripe } from "../_shared/clients.ts";
import { diagnose, json, preflight } from "../_shared/http.ts";

const PAUSE_DAYS = 30;

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;
    if (!["pause", "resume", "status"].includes(action)) return json(req, { error: "Action inconnue" }, 400);

    const { data: rows } = await admin
      .from("subscriptions")
      .select("id, status")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing", "paused"])
      .order("created_at", { ascending: false })
      .limit(1);
    const row = rows?.[0];
    if (!row) return json(req, { error: "Aucun abonnement en cours" }, 404);

    if (action === "status") {
      const sub = await stripe.subscriptions.retrieve(row.id);
      const resumes = sub.pause_collection?.resumes_at ?? null;
      return json(req, { paused: Boolean(sub.pause_collection), resumesAt: resumes ? new Date(resumes * 1000).toISOString() : null });
    }

    if (action === "pause") {
      const resumesAt = Math.floor(Date.now() / 1000) + PAUSE_DAYS * 86400;
      await stripe.subscriptions.update(row.id, { pause_collection: { behavior: "void", resumes_at: resumesAt } });
      await syncSubscription(row.id);
      await admin.rpc("bump_funnel", { p_event: "subscription_paused" }).then(() => undefined, () => undefined);
      return json(req, { paused: true, resumesAt: new Date(resumesAt * 1000).toISOString() });
    }

    // resume
    await stripe.subscriptions.update(row.id, { pause_collection: "" });
    await syncSubscription(row.id);
    return json(req, { paused: false, resumesAt: null });
  } catch (e) {
    console.error("pause-subscription", diagnose(e), e);
    return json(req, { error: "Action impossible pour le moment", code: diagnose(e) }, 500);
  }
});
