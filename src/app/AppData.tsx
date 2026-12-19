import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadMyPlan, type MyPlan } from "../lib/access";
import { track } from "../lib/analytics";
import { activeDaysThisMonth, workoutsThisWeek } from "./activity";
import { addDays, daysBetween, isoDay } from "./dates";
import { repo, type CheckinRow, type MealRow, type WorkoutRow } from "./repo";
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
}

export interface AppData extends AppState {
  level: number;
  nextType: SessionType;
  workoutToday: WorkoutRow | null;
  checkinToday: CheckinRow | null;
  mealsToday: MealRow[];
  proteinsToday: number;
  activeDays: number;
  weekWorkouts: number;
  tip: string;
  addWorkout: (w: Omit<WorkoutRow, "id" | "done_on">) => Promise<{ first: boolean }>;
  saveCheckin: (c: Omit<CheckinRow, "day">) => Promise<void>;
  addMeal: (m: Omit<MealRow, "id" | "eaten_on" | "source"> & { source?: MealRow["source"] }) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AppData | null>(null);

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppData hors de AppDataProvider");
  return v;
}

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
  });

  const reload = useCallback(async () => {
    const today = isoDay();
    const from = addDays(today, -62);
    try {
      const [plan, startDay, workouts, checkins, meals] = await Promise.all([
        loadMyPlan(),
        repo.startDay(),
        repo.workouts(),
        repo.checkins(from),
        repo.meals(from),
      ]);
      setS({ loading: false, error: "", plan, today, startDay, workouts, checkins, meals });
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
    return {
      level: plan ? currentLevel(plan.plan.niveau, startDay, today, plan.plan.seancesSemaine, workouts) : 1,
      nextType: nextSessionType(workouts),
      workoutToday: [...workouts].reverse().find((w) => w.done_on === today) ?? null,
      checkinToday: checkins.find((c) => c.day === today) ?? null,
      mealsToday,
      proteinsToday: mealsToday.reduce((sum, m) => sum + m.proteines_g, 0),
      activeDays: activeDaysThisMonth(today, days),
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
    async deleteMeal(id) {
      await repo.deleteMeal(id);
      await reload();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
