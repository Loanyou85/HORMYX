/**
 * Préférences de rappel et d'emails (table profiles).
 * Mode aperçu : gardées sur l'appareil.
 */
import { supabase } from "../lib/supabase";

export interface Prefs {
  rappels_actives: boolean;
  rappel_heure: string; // HH:MM
  emails_accompagnement: boolean;
}

const KEY = "hormyx.prefs";
export const DEFAULT_PREFS: Prefs = { rappels_actives: false, rappel_heure: "18:30", emails_accompagnement: true };

export async function loadPrefs(): Promise<Prefs> {
  if (!supabase) {
    try {
      return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
    } catch {
      return DEFAULT_PREFS;
    }
  }
  const { data, error } = await supabase.from("profiles").select("rappels_actives, rappel_heure, emails_accompagnement").maybeSingle();
  if (error || !data) return DEFAULT_PREFS;
  return {
    rappels_actives: Boolean(data.rappels_actives),
    rappel_heure: String(data.rappel_heure ?? DEFAULT_PREFS.rappel_heure).slice(0, 5),
    emails_accompagnement: data.emails_accompagnement !== false,
  };
}

export async function savePrefs(patch: Partial<Prefs>): Promise<void> {
  if (!supabase) {
    const cur = await loadPrefs();
    localStorage.setItem(KEY, JSON.stringify({ ...cur, ...patch }));
    return;
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Session expirée, reconnectez-vous.");
  const { error } = await supabase.from("profiles").update(patch).eq("id", data.user.id);
  if (error) throw new Error("Enregistrement impossible. Vérifiez votre connexion.");
}

export const clearLocalPrefs = () => localStorage.removeItem(KEY);
