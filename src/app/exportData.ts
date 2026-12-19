/** Export RGPD (portabilité) : toutes les données de l'utilisatrice, en JSON lisible. */
import { loadMyPlan } from "../lib/access";
import { supabase } from "../lib/supabase";
import { isoDay } from "./dates";
import { repo } from "./repo";

const ALL = "2000-01-01";

export async function exportMyData(): Promise<File> {
  const [plan, workouts, checkins, meals, weekly, user] = await Promise.all([
    loadMyPlan(),
    repo.workouts(),
    repo.checkins(ALL),
    repo.meals(ALL),
    repo.weekly(ALL),
    supabase ? supabase.auth.getUser().then((r) => r.data.user) : Promise.resolve(null),
  ]);
  const data = {
    export: { application: "HORMYX", date: new Date().toISOString(), format: "1" },
    compte: user ? { email: user.email, cree_le: user.created_at } : null,
    bilan: plan?.answers ?? null,
    plan: plan ? { ...plan.plan, ajustements: plan.adjustments } : null,
    seances: workouts,
    checkins,
    repas: meals,
    bilans_hebdo: weekly,
  };
  return new File([JSON.stringify(data, null, 2)], `hormyx-mes-donnees-${isoDay()}.json`, { type: "application/json" });
}
