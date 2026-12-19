/**
 * Enregistre les réponses du bilan et calcule le plan CÔTÉ SERVEUR
 * (le navigateur ne peut pas écrire son plan directement : RLS).
 * Corps : { answers?, adjustments? }. Sans answers, recalcule avec le bilan enregistré.
 */
import { admin, getUser } from "../_shared/clients.ts";
import { diagnose, json, preflight } from "../_shared/http.ts";
import { computePlan } from "../_shared/plan.ts";
import { validateAdjustments, validateAnswers, ValidationError } from "../_shared/validate.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);
  try {
    const body = await req.json();
    // Sans réponses : simple ajustement du plan, à partir du bilan déjà enregistré.
    let source = body.answers;
    if (source === undefined) {
      const { data } = await admin.from("onboarding_answers").select("answers").eq("user_id", user.id).maybeSingle();
      if (!data) return json(req, { error: "Bilan introuvable" }, 404);
      source = data.answers;
    }
    const answers = validateAnswers(source);
    const ajustements = validateAdjustments(body.adjustments);
    const plan = computePlan(answers, ajustements);
    const consentVersion = Deno.env.get("HEALTH_CONSENT_VERSION") ?? "2026-12";

    const { data: previous } = await admin.from("onboarding_answers").select("user_id").eq("user_id", user.id).maybeSingle();

    const results = await Promise.all([
      admin.from("profiles").upsert({
        id: user.id,
        prenom: answers.prenom,
        age: answers.age,
        rappels_actives: answers.rappels.actives,
        rappel_heure: answers.rappels.heure,
      }),
      admin.from("onboarding_answers").upsert({ user_id: user.id, answers, updated_at: new Date().toISOString() }),
      admin.from("plans").upsert({
        user_id: user.id,
        profil: plan.profil.id,
        proteines_jour: plan.proteinesJour,
        proteines_repas: plan.proteinesRepas,
        facteur_proteines: plan.facteurProteines,
        niveau: plan.niveau,
        seances_semaine: plan.seancesSemaine,
        duree_seance: plan.dureeSeance,
        priorites: plan.priorites,
        ajustements,
        computed_at: new Date().toISOString(),
      }),
      previous ? Promise.resolve({ error: null }) : admin.from("health_consents").insert({ user_id: user.id, granted: true, version: consentVersion }),
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) throw failed.error;

    return json(req, { plan, firstSave: !previous });
  } catch (e) {
    if (e instanceof ValidationError) return json(req, { error: e.message }, 400);
    console.error("save-plan", diagnose(e), e);
    return json(req, { error: "Enregistrement impossible", code: diagnose(e) }, 500);
  }
});
