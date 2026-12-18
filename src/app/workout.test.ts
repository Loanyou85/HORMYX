import { describe, expect, it } from "vitest";
import { buildWorkout, currentLevel, intervals, nextSessionType, totalSeconds, type WorkoutRecord } from "./workout";
import { addDays } from "./dates";

describe("durée des séances", () => {
  for (const type of ["bas", "haut", "complet"] as const)
    for (const m of [10, 15, 20] as const)
      it(`${type} ${m} min dure exactement ${m} min`, () => {
        expect(totalSeconds(buildWorkout(type, m, 1))).toBe(m * 60);
        expect(totalSeconds(buildWorkout(type, m, 6))).toBe(m * 60);
      });
  it("séance douce : toujours 10 min, quel que soit le choix", () => {
    const w = buildWorkout("doux", 20, 5);
    expect(totalSeconds(w)).toBe(600);
    expect(w.level).toBe(1);
  });
  it("échauffement au début, retour au calme à la fin", () => {
    const w = buildWorkout("bas", 15, 1);
    expect(w.steps[0].kind).toBe("warmup");
    expect(w.steps.at(-1)!.kind).toBe("cooldown");
  });
});

describe("rotation et progression", () => {
  it("bas → haut → complet, la séance douce ne compte pas", () => {
    const h: WorkoutRecord[] = [];
    expect(nextSessionType(h)).toBe("bas");
    h.push({ done_on: "2027-01-01", type: "bas" });
    expect(nextSessionType(h)).toBe("haut");
    h.push({ done_on: "2027-01-02", type: "doux" });
    expect(nextSessionType(h)).toBe("haut");
    h.push({ done_on: "2027-01-03", type: "haut" }, { done_on: "2027-01-05", type: "complet" });
    expect(nextSessionType(h)).toBe("bas");
  });

  const start = "2027-01-04";
  const sessions = (from: string, n: number): WorkoutRecord[] =>
    Array.from({ length: n }, (_, i) => ({ done_on: addDays(from, i * 2), type: "bas" as const }));

  it("niveau de départ : débutante 1, intermédiaire 3", () => {
    expect(currentLevel("debutante", start, start, 3, [])).toBe(1);
    expect(currentLevel("intermediaire", start, start, 3, [])).toBe(3);
  });
  it("monte après 2 semaines si 75 % des séances sont faites", () => {
    expect(currentLevel("debutante", start, addDays(start, 14), 3, sessions(start, 5))).toBe(2);
  });
  it("ne monte pas si les séances ne sont pas faites", () => {
    expect(currentLevel("debutante", start, addDays(start, 14), 3, sessions(start, 3))).toBe(1);
  });
  it("ne monte pas avant la fin des 2 semaines", () => {
    expect(currentLevel("debutante", start, addDays(start, 13), 3, sessions(start, 6))).toBe(1);
  });
  it("plafonne au niveau 6", () => {
    expect(currentLevel("intermediaire", start, addDays(start, 140), 3, sessions(start, 70))).toBe(6);
  });
  it("effort plus long à mesure que le niveau monte", () => {
    expect(intervals(1).work).toBeLessThan(intervals(3).work);
    expect(intervals(3).work).toBeLessThan(intervals(6).work);
  });
  it("variantes : pompes au mur au début, sur les genoux au niveau 5", () => {
    const name = (l: number) => buildWorkout("haut", 10, l).circuit.find((c) => c.exercise.id === "pompes_inclinees")!.name;
    expect(name(1)).toBe("Pompes contre le mur");
    expect(name(3)).toBe("Pompes inclinées");
    expect(name(5)).toBe("Pompes sur les genoux");
  });
});
