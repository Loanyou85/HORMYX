/**
 * Suivi : moyennes hebdomadaires et observations automatiques (règles simples).
 * Les observations décrivent des tendances dans les notes de l'utilisatrice,
 * jamais une cause ni un diagnostic.
 */
import { addDays, weekStart } from "./dates";
import { TRIGGERS, type CheckinRow, type MealRow, type TriggerId, type WeeklyRow, type WorkoutRow } from "./repo";

export type Metric = "energie" | "sommeil" | "bouffees" | "humeur" | "fringales";
export const METRICS: { key: Metric; label: string; better: "haut" | "bas" }[] = [
  { key: "energie", label: "Énergie", better: "haut" },
  { key: "sommeil", label: "Sommeil", better: "haut" },
  { key: "bouffees", label: "Bouffées de chaleur", better: "bas" },
  { key: "humeur", label: "Humeur", better: "haut" },
  { key: "fringales", label: "Fringales", better: "bas" },
];

/** Lundis des `n` dernières semaines, de la plus ancienne à la semaine en cours. */
export function lastWeeks(today: string, n: number): string[] {
  const current = weekStart(today);
  return Array.from({ length: n }, (_, i) => addDays(current, (i - n + 1) * 7));
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const round1 = (x: number) => Math.round(x * 10) / 10;
export const fr1 = (x: number) => round1(x).toLocaleString("fr-FR", { maximumFractionDigits: 1 });

export type WeekAverage = { week: string; n: number } & Record<Metric, number | null>;

export function weeklyAverages(checkins: CheckinRow[], weeks: string[]): WeekAverage[] {
  return weeks.map((week) => {
    const end = addDays(week, 7);
    const rows = checkins.filter((c) => c.day >= week && c.day < end);
    const avg = (k: Metric) => {
      const m = mean(rows.map((r) => r[k]));
      return m === null ? null : round1(m);
    };
    return { week, n: rows.length, energie: avg("energie"), sommeil: avg("sommeil"), bouffees: avg("bouffees"), humeur: avg("humeur"), fringales: avg("fringales") };
  });
}

export interface WeekMeasure {
  week: string;
  tour: number | null;
  poids: number | null;
  force: number | null;
}

/** Mesures par semaine ; la semaine du bilan reprend les mesures du bilan si rien n'a été saisi. */
export function weeklyMeasures(weekly: WeeklyRow[], weeks: string[], baseline?: { week: string; tour: number; poids: number }): WeekMeasure[] {
  return weeks.map((week) => {
    const w = weekly.find((x) => x.week === week);
    if (w) return { week, tour: w.tour_taille_cm, poids: w.poids_kg, force: w.force_reps };
    if (baseline && baseline.week === week) return { week, tour: baseline.tour || null, poids: baseline.poids || null, force: null };
    return { week, tour: null, poids: null, force: null };
  });
}

export interface Insight {
  id: string;
  text: string;
  tone: "positif" | "attention";
}

const MIN_DAYS = 3;
const label = (id: TriggerId) => TRIGGERS.find((t) => t.id === id)!.label.toLowerCase();

/** Compare la moyenne d'un indicateur entre deux groupes de jours (au moins 3 jours chacun). */
function compare(rows: CheckinRow[], inGroup: (c: CheckinRow) => boolean, k: Metric) {
  const a = rows.filter(inGroup).map((c) => c[k]);
  const b = rows.filter((c) => !inGroup(c)).map((c) => c[k]);
  if (a.length < MIN_DAYS || b.length < MIN_DAYS) return null;
  return { with: mean(a)!, without: mean(b)!, diff: mean(a)! - mean(b)! };
}

export function computeInsights(input: {
  today: string;
  checkins: CheckinRow[];
  workouts: WorkoutRow[];
  meals: MealRow[];
  proteinTarget: number;
}): Insight[] {
  const { today, proteinTarget } = input;
  const from = addDays(today, -27);
  const rows = input.checkins.filter((c) => c.day >= from && c.day <= today);
  const out: (Insight & { weight: number })[] = [];

  // 1. Déclencheurs et bouffées de chaleur, le jour même
  for (const t of TRIGGERS) {
    const r = compare(rows, (c) => c.declencheurs.includes(t.id), "bouffees");
    if (r && r.diff >= 0.8) {
      out.push({
        id: `bouffees-${t.id}`,
        weight: r.diff,
        tone: "attention",
        text: `Vos bouffées de chaleur sont plus marquées les jours avec ${label(t.id)} : ${fr1(r.with)} contre ${fr1(r.without)} sur 5.`,
      });
    }
  }

  // 2. Alcool ou café tardif et sommeil de la nuit suivante (noté le lendemain)
  const byDay = new Map(input.checkins.map((c) => [c.day, c]));
  for (const id of ["alcool", "cafe_apres_14h"] as TriggerId[]) {
    const pairs = rows.map((c) => ({ c, next: byDay.get(addDays(c.day, 1)) })).filter((p) => p.next);
    const a = pairs.filter((p) => p.c.declencheurs.includes(id)).map((p) => p.next!.sommeil);
    const b = pairs.filter((p) => !p.c.declencheurs.includes(id)).map((p) => p.next!.sommeil);
    if (a.length >= MIN_DAYS && b.length >= MIN_DAYS && mean(b)! - mean(a)! >= 0.8) {
      out.push({
        id: `sommeil-${id}`,
        weight: mean(b)! - mean(a)!,
        tone: "attention",
        text: `Vous notez un sommeil moins bon après les jours avec ${label(id)} : ${fr1(mean(a)!)} contre ${fr1(mean(b)!)} sur 5.`,
      });
    }
  }

  // 3. Séance et énergie / humeur le même jour
  const workoutDays = new Set(input.workouts.map((w) => w.done_on));
  for (const k of ["energie", "humeur"] as Metric[]) {
    const r = compare(rows, (c) => workoutDays.has(c.day), k);
    if (r && r.diff >= 0.5) {
      out.push({
        id: `seance-${k}`,
        weight: r.diff,
        tone: "positif",
        text: `Votre ${k === "energie" ? "énergie est" : "humeur est"} meilleure les jours avec séance : ${fr1(r.with)} contre ${fr1(r.without)} sur 5.`,
      });
    }
  }

  // 4. Objectif protéines atteint et fringales (jours où des repas ont été notés)
  const proteinByDay = new Map<string, number>();
  for (const m of input.meals) proteinByDay.set(m.eaten_on, (proteinByDay.get(m.eaten_on) ?? 0) + m.proteines_g);
  const logged = rows.filter((c) => proteinByDay.has(c.day));
  const r4 = compare(logged, (c) => proteinByDay.get(c.day)! >= proteinTarget, "fringales");
  if (r4 && r4.diff <= -0.5) {
    out.push({
      id: "proteines-fringales",
      weight: -r4.diff,
      tone: "positif",
      text: `Vos fringales sont plus faibles les jours où vous atteignez votre objectif protéines : ${fr1(r4.with)} contre ${fr1(r4.without)} sur 5.`,
    });
  }

  // 5. Évolution : 14 derniers jours contre les 14 précédents
  const recent = rows.filter((c) => c.day > addDays(today, -14));
  const before = rows.filter((c) => c.day <= addDays(today, -14));
  if (recent.length >= 5 && before.length >= 5) {
    for (const m of METRICS) {
      const now = mean(recent.map((c) => c[m.key]))!;
      const then = mean(before.map((c) => c[m.key]))!;
      const better = m.better === "haut" ? now - then : then - now;
      if (better >= 0.5) {
        out.push({
          id: `tendance-${m.key}`,
          weight: better,
          tone: "positif",
          text: `${m.label} : ${m.better === "haut" ? "en hausse" : "en baisse"} ces deux dernières semaines (${fr1(now)} contre ${fr1(then)} sur 5).`,
        });
      }
    }
  }

  return out
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4)
    .map(({ weight: _w, ...i }) => i);
}

/** Nombre de check-ins sur les 28 derniers jours (seuil d'affichage des observations). */
export const checkinsLast28 = (checkins: CheckinRow[], today: string) => checkins.filter((c) => c.day > addDays(today, -28) && c.day <= today).length;
