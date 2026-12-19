import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadMyPlan, type MyPlan } from "../lib/access";
import { track } from "../lib/analytics";
import { activeDaysThisMonth, workoutsThisWeek } from "./activity";
import { addDays, daysBetween, isoDay, weekStart } from "./dates";
import { repo, type CheckinRow, type MealRow, type Totals, type WeeklyRow, type WorkoutRow } from "./repo";
import { badges as computeBadges, focusDuMois, weekdayOf, weekRecap, type Badge, type Focus, type WeekRecap } from "../../supabase/functions/_shared/retention";
import { tipOfDay } from "./tips";
import { currentLevel, nextSessionType, type SessionType } from "./workout";

interface AppState {
  loading: boolean;
  error: string;
  plan: MyPlan | null;
  today: string;
  startDay: string;
  workouts: WorkoutRow[];
  checkins: CheckinRow[];
  meals: MealRow[];
  weekly: WeeklyRow[];
  totals: Totals | null;
  seenBadges: string[];
}

export interface AppData extends AppState {
  level: number;
  nextType: SessionType;
  workoutToday: WorkoutRow | null;
  checkinToday: CheckinRow | null;
  mealsToday: MealRow[];
  weeklyThisWeek: WeeklyRow | null;
  proteinsToday: number;
  activeDays: number;
  weekWorkouts: number;
  tip: string;
  badges: Badge[];
  /** Dernier badge obtenu et pas encore vu dans Suivi. */
  newBadge: Badge | null;
  markBadgesSeen: () => void;
  focus: Focus;
  /** Dimanche : la semaine en cours ; lundi : la semaine passée. Sinon null. */
  recap: { titre: string; data: WeekRecap } | null;
  addWorkout: (w: Omit<WorkoutRow, "id" | "done_on">) => Promise<{ first: boolean }>;
  saveCheckin: (c: Omit<CheckinRow, "day">) => Promise<void>;
  addMeal: (m: Omit<MealRow, "id" | "eaten_on" | "source"> & { source?: MealRow["source"] }) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  saveWeekly: (w: Omit<WeeklyRow, "week">) => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AppData | null>(null);

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppData hors de AppDataProvider");
  return v;
}

const SEEN_KEY = "hormyx.badges-vus";
const readSeen = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

const once = (key: string, fn: () => void) => {
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  fn();
};

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<AppState>({
    loading: true,
    error: "",
    plan: null,
    today: isoDay(),
    startDay: isoDay(),
    workouts: [],
    checkins: [],
    meals: [],
    weekly: [],
    totals: null,
    seenBadges: readSeen(),
  });

  const reload = useCallback(async () => {
    const today = isoDay();
    // 13 semaines : graphiques sur 12 semaines + semaine en cours
    const from = addDays(weekStart(today), -7 * 12);
    try {
      const [plan, startDay, workouts, checkins, meals, weekly, totals] = await Promise.all([
        loadMyPlan(),
        repo.startDay(),
        repo.workouts(),
        repo.checkins(from),
        repo.meals(from),
        repo.weekly(from),
        repo.totals().catch(() => null), // badges seulement : jamais bloquant
      ]);
      setS((p) => ({ ...p, loading: false, error: "", plan, today, startDay, workouts, checkins, meals, weekly, totals }));
    } catch (e) {
      setS((p) => ({ ...p, loading: false, error: e instanceof Error ? e.message : "Chargement impossible" }));
    }
  }, []);

  useEffect(() => {
    void reload();
    // Nouveau jour pendant que l'app est ouverte, ou retour sur l'onglet
    const onVisible = () => document.visibilityState === "visible" && isoDay() !== s.today && void reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload, s.today]);

  const derived = useMemo(() => {
    const { today, startDay, workouts, checkins, meals, plan } = s;
    const mealsToday = meals.filter((m) => m.eaten_on === today);
    const days = [...workouts.map((w) => w.done_on), ...checkins.map((c) => c.day), ...meals.map((m) => m.eaten_on)];
    const activeDays = activeDaysThisMonth(today, days);

    const sortedWeekly = [...s.weekly].sort((a, b) => a.week.localeCompare(b.week));
    const lastTour = sortedWeekly.at(-1)?.tour_taille_cm ?? null;
    const firstTour = s.totals?.premierTour ?? sortedWeekly[0]?.tour_taille_cm ?? null;
    const badges = computeBadges({
      seances: workouts.length,
      checkins: Math.max(s.totals?.checkins ?? 0, checkins.length),
      scans: Math.max(s.totals?.scans ?? 0, meals.filter((m) => m.source === "scan").length),
      tourDepuisDebut: firstTour !== null && lastTour !== null ? Math.round((lastTour - firstTour) * 10) / 10 : null,
      joursActifsMois: activeDays,
    });
    const newBadge = [...badges].reverse().find((b) => b.obtenu && !s.seenBadges.includes(b.id)) ?? null;

    const wd = weekdayOf(today);
    let recap: AppData["recap"] = null;
    if (plan && (wd === 6 || wd === 0)) {
      const monday = wd === 6 ? weekStart(today) : addDays(weekStart(today), -7);
      // Pas de bilan d'une semaine où l'abonnement n'avait pas commencé
      if (addDays(monday, 6) >= startDay) {
        recap = {
          titre: wd === 6 ? "Votre semaine" : "Votre semaine passée",
          data: weekRecap({
            weekStart: monday,
            checkins,
            workouts,
            meals,
            weekly: s.weekly,
            plan: { proteines_jour: plan.plan.proteinesJour, seances_semaine: plan.plan.seancesSemaine },
            alimentation: plan.answers.alimentation,
          }),
        };
      }
    }

    return {
      badges,
      newBadge,
      focus: focusDuMois(today),
      recap,
      level: plan ? currentLevel(plan.plan.niveau, startDay, today, plan.plan.seancesSemaine, workouts) : 1,
      nextType: nextSessionType(workouts),
      workoutToday: [...workouts].reverse().find((w) => w.done_on === today) ?? null,
      checkinToday: checkins.find((c) => c.day === today) ?? null,
      mealsToday,
      weeklyThisWeek: s.weekly.find((w) => w.week === weekStart(today)) ?? null,
      proteinsToday: mealsToday.reduce((sum, m) => sum + m.proteines_g, 0),
      activeDays,
      weekWorkouts: workoutsThisWeek(today, workouts.map((w) => w.done_on)),
      tip: plan ? tipOfDay(plan.plan.profil.id, startDay, today) : "",
      days,
    };
  }, [s]);

  // Événement « actif au 7e jour » (une seule fois)
  useEffect(() => {
    if (s.loading) return;
    const n = daysBetween(s.startDay, s.today);
    if (n >= 6 && n <= 8 && derived.days.includes(s.today)) once("hormyx.evt.day7", () => track("day7_active"));
  }, [s.loading, s.startDay, s.today, derived.days]);

  const value: AppData = {
    ...s,
    ...derived,
    reload,
    markBadgesSeen() {
      const earned = derived.badges.filter((b) => b.obtenu).map((b) => b.id);
      if (earned.every((id) => s.seenBadges.includes(id))) return;
      const next = [...new Set([...s.seenBadges, ...earned])];
      localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      setS((p) => ({ ...p, seenBadges: next }));
    },
    async addWorkout(w) {
      const first = s.workouts.length === 0;
      await repo.addWorkout({ ...w, done_on: isoDay() });
      if (first) once("hormyx.evt.first_workout", () => track("first_workout"));
      await reload();
      return { first };
    },
    async saveCheckin(c) {
      await repo.saveCheckin({ ...c, day: isoDay() });
      track("checkin_done");
      await reload();
    },
    async addMeal({ source = "manuel", ...m }) {
      await repo.addMeal({ ...m, eaten_on: isoDay(), source });
      if (source === "scan") once("hormyx.evt.first_scan", () => track("first_scan"));
      await reload();
    },
    async saveWeekly(w) {
      await repo.saveWeekly({ ...w, week: weekStart(isoDay()) });
      await reload();
    },
    async deleteMeal(id) {
      await repo.deleteMeal(id);
      await reload();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
