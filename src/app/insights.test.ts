import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { computeInsights, lastWeeks, weeklyAverages, weeklyMeasures } from "./insights";
import type { CheckinRow, MealRow, TriggerId, WorkoutRow } from "./repo";

const TODAY = "2027-01-31"; // dimanche
const day = (n: number) => addDays(TODAY, -n);
const ck = (n: number, v: Partial<CheckinRow> = {}): CheckinRow => ({
  day: day(n),
  energie: 3,
  sommeil: 3,
  bouffees: 3,
  humeur: 3,
  fringales: 3,
  declencheurs: [],
  ...v,
});
const run = (checkins: CheckinRow[], extra: { workouts?: WorkoutRow[]; meals?: MealRow[] } = {}) =>
  computeInsights({ today: TODAY, checkins, workouts: extra.workouts ?? [], meals: extra.meals ?? [], proteinTarget: 90 });

describe("semaines et moyennes", () => {
  it("lastWeeks renvoie des lundis, du plus ancien à la semaine en cours", () => {
    expect(lastWeeks(TODAY, 4)).toEqual(["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
  });

  it("moyennes par semaine, null sans check-in", () => {
    const rows = [ck(0, { energie: 4 }), ck(1, { energie: 2 }), ck(10, { energie: 5 })];
    const w = weeklyAverages(rows, lastWeeks(TODAY, 3));
    expect(w.map((x) => x.energie)).toEqual([null, 5, 3]);
    expect(w[2].n).toBe(2);
  });

  it("mesures : la semaine du bilan reprend le bilan si rien n'est saisi", () => {
    const weeks = lastWeeks(TODAY, 3);
    const m = weeklyMeasures([{ week: weeks[2], tour_taille_cm: 90, poids_kg: null, force_reps: 12 }], weeks, { week: weeks[0], tour: 92, poids: 74 });
    expect(m.map((x) => x.tour)).toEqual([92, null, 90]);
    expect(m[2].force).toBe(12);
  });
});

describe("observations automatiques", () => {
  it("rien sans assez de données", () => {
    expect(run([ck(0), ck(1, { declencheurs: ["alcool"], bouffees: 5 })])).toEqual([]);
  });

  it("bouffées plus marquées les jours avec alcool (3 jours de chaque côté)", () => {
    const rows = [
      ...[0, 2, 4].map((n) => ck(n, { declencheurs: ["alcool"] as TriggerId[], bouffees: 4 })),
      ...[1, 3, 5].map((n) => ck(n, { bouffees: 2 })),
    ];
    const ins = run(rows);
    expect(ins.find((i) => i.id === "bouffees-alcool")?.text).toBe("Vos bouffées de chaleur sont plus marquées les jours avec alcool : 4 contre 2 sur 5.");
  });

  it("pas d'observation si l'écart est faible", () => {
    const rows = [...[0, 2, 4].map((n) => ck(n, { declencheurs: ["stress"] as TriggerId[], bouffees: 3 })), ...[1, 3, 5].map((n) => ck(n, { bouffees: 3 }))];
    expect(run(rows).some((i) => i.id.startsWith("bouffees"))).toBe(false);
  });

  it("sommeil moins bon la nuit après l'alcool", () => {
    // alcool les jours 9, 7, 5 ; sommeil noté le lendemain (8, 6, 4) = 2 ; autres nuits = 4
    const rows = Array.from({ length: 10 }, (_, n) => ck(n, { sommeil: [8, 6, 4].includes(n) ? 2 : 4, declencheurs: [9, 7, 5].includes(n) ? ["alcool"] : [] }));
    expect(run(rows).some((i) => i.id === "sommeil-alcool")).toBe(true);
  });

  it("énergie meilleure les jours avec séance", () => {
    const rows = Array.from({ length: 6 }, (_, n) => ck(n, { energie: n % 2 ? 2 : 4 }));
    const workouts: WorkoutRow[] = [0, 2, 4].map((n) => ({ id: String(n), done_on: day(n), type: "bas", niveau: 1, duree_min: 15 }));
    const ins = run(rows, { workouts });
    expect(ins.find((i) => i.id === "seance-energie")).toMatchObject({ tone: "positif" });
  });

  it("fringales plus faibles quand l'objectif protéines est atteint", () => {
    const rows = Array.from({ length: 6 }, (_, n) => ck(n, { fringales: n % 2 ? 4 : 2 }));
    const meals: MealRow[] = Array.from({ length: 6 }, (_, n) => ({ id: String(n), eaten_on: day(n), label: "x", proteines_g: n % 2 ? 40 : 95, legumes: null, source: "manuel" }));
    expect(run(rows, { meals }).some((i) => i.id === "proteines-fringales")).toBe(true);
  });

  it("tendance : bouffées en baisse sur 2 semaines", () => {
    const rows = Array.from({ length: 28 }, (_, n) => ck(n, { bouffees: n < 14 ? 2 : 4 }));
    expect(run(rows).find((i) => i.id === "tendance-bouffees")?.text).toContain("en baisse");
  });

  it("au plus 4 observations, jamais de vocabulaire médical", () => {
    const rows = Array.from({ length: 28 }, (_, n) =>
      ck(n, { bouffees: n % 2 ? 5 : 1, energie: n < 14 ? 5 : 1, sommeil: n < 14 ? 5 : 1, humeur: n < 14 ? 5 : 1, declencheurs: n % 2 ? ["alcool", "stress", "epice"] : [] }),
    );
    const ins = run(rows);
    expect(ins.length).toBeLessThanOrEqual(4);
    for (const i of ins) expect(i.text).not.toMatch(/diagnostic|traitement|guérir|hormone/i);
  });
});
