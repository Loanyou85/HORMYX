/**
 * Accès aux données du quotidien (séances, check-ins, repas).
 * Deux implémentations : Supabase (abonnée connectée) et appareil (mode aperçu).
 */
import { supabase } from "../lib/supabase";
import { isoDay } from "./dates";
import type { SessionType } from "./workout";

export interface WorkoutRow {
  id: string;
  done_on: string;
  type: SessionType;
  niveau: number;
  duree_min: number;
}

export const TRIGGERS = [
  { id: "alcool", label: "Alcool" },
  { id: "cafe_apres_14h", label: "Café après 14 h" },
  { id: "epice", label: "Plat épicé" },
  { id: "stress", label: "Stress" },
  { id: "mauvaise_nuit", label: "Mauvaise nuit" },
] as const;
export type TriggerId = (typeof TRIGGERS)[number]["id"];

export interface CheckinRow {
  day: string;
  energie: number;
  sommeil: number;
  bouffees: number;
  humeur: number;
  fringales: number;
  declencheurs: TriggerId[];
}

export interface MealRow {
  id: string;
  eaten_on: string;
  label: string;
  proteines_g: number;
  legumes: "oui" | "peu" | "non" | null;
  source: "manuel" | "scan";
}

export interface WeeklyRow {
  week: string; // lundi
  tour_taille_cm: number;
  poids_kg: number | null;
  force_reps: number | null;
}

/** Compteurs depuis le début (les listes chargées ne couvrent que 13 semaines). */
export interface Totals {
  checkins: number;
  scans: number;
  premierTour: number | null; // tour de taille du tout premier bilan hebdomadaire
}

export interface Repo {
  startDay(): Promise<string>;
  totals(): Promise<Totals>;
  workouts(): Promise<WorkoutRow[]>;
  addWorkout(w: Omit<WorkoutRow, "id">): Promise<void>;
  checkins(fromDay: string): Promise<CheckinRow[]>;
  saveCheckin(c: CheckinRow): Promise<void>;
  meals(fromDay: string): Promise<MealRow[]>;
  addMeal(m: Omit<MealRow, "id">): Promise<void>;
  deleteMeal(id: string): Promise<void>;
  weekly(fromWeek: string): Promise<WeeklyRow[]>;
  saveWeekly(w: WeeklyRow): Promise<void>;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const weeklyRow = (r: WeeklyRow): WeeklyRow => ({
  week: r.week,
  tour_taille_cm: Number(r.tour_taille_cm),
  poids_kg: num(r.poids_kg),
  force_reps: num(r.force_reps),
});

/* ---------------- Supabase ---------------- */

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error("Enregistrement impossible. Vérifiez votre connexion.");
  return res.data as T;
}

const supabaseRepo = (): Repo => {
  const db = supabase!;
  return {
    async startDay() {
      const { data } = await db.from("profiles").select("created_at").maybeSingle();
      return data?.created_at ? isoDay(new Date(data.created_at)) : isoDay();
    },
    async totals() {
      const [c, m, w] = await Promise.all([
        db.from("checkins").select("day", { count: "exact", head: true }),
        db.from("meals").select("id", { count: "exact", head: true }).eq("source", "scan"),
        db.from("weekly_checks").select("tour_taille_cm").order("week").limit(1),
      ]);
      if (c.error || m.error || w.error) throw new Error("Chargement impossible");
      return { checkins: c.count ?? 0, scans: m.count ?? 0, premierTour: num(w.data?.[0]?.tour_taille_cm) };
    },
    async workouts() {
      return check(await db.from("workouts").select("id, done_on, type, niveau, duree_min").order("done_on"));
    },
    async addWorkout(w) {
      check(await db.from("workouts").insert(w));
    },
    async checkins(fromDay) {
      return check(await db.from("checkins").select("day, energie, sommeil, bouffees, humeur, fringales, declencheurs").gte("day", fromDay).order("day"));
    },
    async saveCheckin(c) {
      check(await db.from("checkins").upsert(c, { onConflict: "user_id,day" }));
    },
    async meals(fromDay) {
      return check(await db.from("meals").select("id, eaten_on, label, proteines_g, legumes, source").gte("eaten_on", fromDay).order("created_at"));
    },
    async addMeal(m) {
      check(await db.from("meals").insert(m));
    },
    async deleteMeal(id) {
      check(await db.from("meals").delete().eq("id", id));
    },
    async weekly(fromWeek) {
      const rows = check(await db.from("weekly_checks").select("week, tour_taille_cm, poids_kg, force_reps").gte("week", fromWeek).order("week"));
      return (rows as WeeklyRow[]).map(weeklyRow);
    },
    async saveWeekly(w) {
      check(await db.from("weekly_checks").upsert(w, { onConflict: "user_id,week" }));
    },
  };
};

/* ---------------- Appareil (aperçu) ---------------- */

interface LocalData {
  start: string;
  workouts: WorkoutRow[];
  checkins: CheckinRow[];
  meals: MealRow[];
  weekly?: WeeklyRow[];
}
const KEY = "hormyx.app-data.v1";
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function load(): LocalData {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as LocalData | null;
    if (d) return d;
  } catch {
    /* données illisibles : on repart de zéro */
  }
  const fresh: LocalData = { start: isoDay(), workouts: [], checkins: [], meals: [] };
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}
const save = (d: LocalData) => localStorage.setItem(KEY, JSON.stringify(d));

const localRepo = (): Repo => ({
  async startDay() {
    return load().start;
  },
  async totals() {
    const d = load();
    const first = [...(d.weekly ?? [])].sort((a, b) => a.week.localeCompare(b.week))[0];
    return { checkins: d.checkins.length, scans: d.meals.filter((m) => m.source === "scan").length, premierTour: first ? first.tour_taille_cm : null };
  },
  async workouts() {
    return [...load().workouts].sort((a, b) => a.done_on.localeCompare(b.done_on));
  },
  async addWorkout(w) {
    const d = load();
    d.workouts.push({ ...w, id: uid() });
    save(d);
  },
  async checkins(fromDay) {
    return load().checkins.filter((c) => c.day >= fromDay).sort((a, b) => a.day.localeCompare(b.day));
  },
  async saveCheckin(c) {
    const d = load();
    d.checkins = [...d.checkins.filter((x) => x.day !== c.day), c];
    save(d);
  },
  async meals(fromDay) {
    return load().meals.filter((m) => m.eaten_on >= fromDay);
  },
  async addMeal(m) {
    const d = load();
    d.meals.push({ ...m, id: uid() });
    save(d);
  },
  async deleteMeal(id) {
    const d = load();
    d.meals = d.meals.filter((m) => m.id !== id);
    save(d);
  },
  async weekly(fromWeek) {
    return (load().weekly ?? []).filter((w) => w.week >= fromWeek).sort((a, b) => a.week.localeCompare(b.week));
  },
  async saveWeekly(w) {
    const d = load();
    d.weekly = [...(d.weekly ?? []).filter((x) => x.week !== w.week), w];
    save(d);
  },
});

export const repo: Repo = supabase ? supabaseRepo() : localRepo();
export const clearLocalAppData = () => {
  localStorage.removeItem(KEY);
  localStorage.removeItem("hormyx.badges-vus");
};
