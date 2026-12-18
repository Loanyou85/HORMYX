/**
 * Construction des séances. Pur : testé dans workout.test.ts.
 *
 * - 3 séances en rotation : bas du corps → haut du corps + gainage → complet.
 * - Durée exacte : 10, 15 ou 20 min (1 min d'échauffement, 1 min de retour au calme,
 *   et des créneaux d'1 min « effort + récupération » entre les deux).
 * - Niveau 1 à 6 : monte toutes les 2 semaines si les séances ont été faites.
 * - Jour de fatigue : séance douce de 10 min.
 */
import { addDays, daysBetween } from "./dates";
import { ex, type Exercise } from "./exercises";
import type { Niveau } from "../lib/plan";

export type SessionType = "bas" | "haut" | "complet" | "doux";
export const ROTATION: SessionType[] = ["bas", "haut", "complet"];

export const SESSIONS: Record<SessionType, { name: string; short: string; exercises: string[] }> = {
  bas: { name: "Bas du corps", short: "Cuisses et fessiers", exercises: ["squat_chaise", "fente_arriere", "pont_fessier", "mollets"] },
  haut: {
    name: "Haut du corps + gainage",
    short: "Bras, dos et ventre",
    exercises: ["pompes_inclinees", "rowing_bouteilles", "planche_genoux", "developpe_epaules", "bird_dog"],
  },
  complet: {
    name: "Corps complet",
    short: "Tout le corps",
    exercises: ["squat_sumo", "pompes_inclinees", "pont_fessier", "rowing_bouteilles", "dead_bug"],
  },
  doux: {
    name: "Séance douce",
    short: "Pour les jours de fatigue",
    exercises: ["marche_sur_place", "cercles_bras", "pont_fessier", "ouverture_poitrine", "respiration"],
  },
};

export const MAX_LEVEL = 6;

/** Effort / récupération (secondes) par niveau ; total toujours 60 s. */
export function intervals(level: number): { work: number; rest: number } {
  if (level <= 1) return { work: 30, rest: 30 };
  if (level === 2) return { work: 35, rest: 25 };
  if (level <= 4) return { work: 40, rest: 20 };
  return { work: 45, rest: 15 };
}

export interface WorkoutRecord {
  done_on: string;
  type: SessionType;
}

/** Prochaine séance de la rotation (la séance douce ne la fait pas avancer). */
export function nextSessionType(history: WorkoutRecord[]): SessionType {
  const n = history.filter((w) => w.type !== "doux").length;
  return ROTATION[n % ROTATION.length];
}

export const startLevel = (niveau: Niveau) => (niveau === "intermediaire" ? 3 : 1);

/**
 * Niveau du jour : +1 par bloc de 14 jours terminé où au moins 75 % des séances
 * prévues ont été faites (ex. 3 séances/semaine → 5 séances sur 2 semaines).
 */
export function currentLevel(niveau: Niveau, startDay: string, today: string, seancesSemaine: number, history: WorkoutRecord[]): number {
  let level = startLevel(niveau);
  const blocks = Math.floor(daysBetween(startDay, today) / 14);
  const needed = Math.ceil(seancesSemaine * 2 * 0.75);
  for (let b = 0; b < blocks; b++) {
    const from = addDays(startDay, b * 14);
    const to = addDays(startDay, (b + 1) * 14);
    const done = history.filter((w) => w.done_on >= from && w.done_on < to).length;
    if (done >= needed) level = Math.min(MAX_LEVEL, level + 1);
  }
  return level;
}

export type StepKind = "warmup" | "work" | "rest" | "cooldown";

export interface Step {
  kind: StepKind;
  exercise: Exercise;
  name: string;
  cue: string;
  target: string;
  seconds: number;
  /** Pour la récupération : le prochain exercice. */
  next?: { name: string; exercise: Exercise };
}

export interface Workout {
  type: SessionType;
  name: string;
  level: number;
  minutes: number;
  steps: Step[];
  /** Exercices du circuit, dans l'ordre (aperçu avant de commencer). */
  circuit: { exercise: Exercise; name: string; target: string }[];
}

function describe(e: Exercise, level: number) {
  const v = e.variant?.(level);
  return { name: v?.name ?? e.name, cue: v?.cue ?? e.cue, target: e.target(level) };
}

export function buildWorkout(type: SessionType, minutes: 10 | 15 | 20, level: number): Workout {
  const doux = type === "doux";
  const mins = doux ? 10 : minutes;
  const lvl = doux ? 1 : level;
  const ids = SESSIONS[type].exercises;
  const { work, rest } = doux ? { work: 45, rest: 15 } : intervals(lvl);
  const steps: Step[] = [];

  const warm = (id: string, kind: StepKind) => {
    const e = ex(id);
    steps.push({ kind, exercise: e, ...describe(e, 1), seconds: 30 });
  };

  if (!doux) {
    warm("marche_sur_place", "warmup");
    warm("cercles_bras", "warmup");
  }
  const slots = doux ? mins : mins - 2;
  for (let i = 0; i < slots; i++) {
    const e = ex(ids[i % ids.length]);
    steps.push({ kind: "work", exercise: e, ...describe(e, lvl), seconds: work });
    const n = i + 1 < slots ? ex(ids[(i + 1) % ids.length]) : doux ? null : ex("respiration");
    steps.push({
      kind: "rest",
      exercise: e,
      name: "Récupération",
      cue: "Respirez, buvez une gorgée d'eau si besoin.",
      target: "",
      seconds: rest,
      next: n ? { name: describe(n, lvl).name, exercise: n } : undefined,
    });
  }
  if (!doux) {
    warm("respiration", "cooldown");
    warm("ouverture_poitrine", "cooldown");
  } else {
    steps.pop(); // pas de récupération après le dernier exercice doux…
    steps[steps.length - 1].seconds += rest; // …le temps est rendu à l'exercice
  }

  return {
    type,
    name: SESSIONS[type].name,
    level: lvl,
    minutes: mins,
    steps,
    circuit: ids.map((id) => {
      const e = ex(id);
      const d = describe(e, lvl);
      return { exercise: e, name: d.name, target: d.target };
    }),
  };
}

export const totalSeconds = (w: Workout) => w.steps.reduce((s, x) => s + x.seconds, 0);
