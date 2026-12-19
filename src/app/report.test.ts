import { describe, expect, it } from "vitest";
import { emptyAnswers } from "../lib/plan";
import { addDays } from "./dates";
import { buildReport, summarize, type ReportInput } from "./report";
import type { CheckinRow } from "./repo";

const TODAY = "2027-03-28";
const checkins: CheckinRow[] = Array.from({ length: 60 }, (_, n) => ({
  day: addDays(TODAY, -n),
  energie: n < 28 ? 4 : 2,
  sommeil: 3,
  bouffees: n % 3 === 0 ? 4 : 2,
  humeur: 3,
  fringales: 2,
  declencheurs: n % 5 === 0 ? ["alcool"] : [],
}));
const input: ReportInput = {
  today: TODAY,
  startDay: addDays(TODAY, -70),
  answers: { ...emptyAnswers, prenom: "Claire", age: 52, regles: "irregulieres", duree: "1_2ans", gene: ["bouffees", "sommeil"], tourTailleCm: 92, poidsKg: 74 },
  proteinTarget: 90,
  checkins,
  workouts: [{ id: "1", done_on: addDays(TODAY, -3), type: "bas", niveau: 1, duree_min: 15 }],
  meals: [],
  weekly: [{ week: "2027-03-22", tour_taille_cm: 90, poids_kg: 73.5, force_reps: 12 }],
};

describe("rapport médecin", () => {
  it("résume la période de 12 semaines", () => {
    const s = summarize(input);
    expect(s.weeks).toHaveLength(12);
    expect(s.nCheckins).toBe(checkins.filter((c) => c.day >= s.from).length);
    expect(s.averages.find((a) => a.key === "energie")!.last4).toBe(4);
    expect(s.triggers).toEqual([{ label: "Alcool", days: checkins.filter((c) => c.day >= s.from && c.declencheurs.length).length }]);
    expect(s.workouts).toBe(1);
  });

  it("produit un vrai PDF de 2 pages", async () => {
    const blob = await buildReport(input);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const head = new TextDecoder().decode(bytes.slice(0, 5));
    expect(head).toBe("%PDF-");
    const body = new TextDecoder("latin1").decode(bytes);
    expect((body.match(/\/Type \/Page\b/g) ?? []).length).toBe(2);
    expect(body).toContain("HORMYX");
  });

  it("fonctionne sans aucune donnée", async () => {
    const blob = await buildReport({ ...input, checkins: [], workouts: [], weekly: [] });
    expect(blob.size).toBeGreaterThan(1000);
  });
});
