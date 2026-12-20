import { describe, expect, it } from "vitest";
import { QUESTION_COUNT } from "./count";
import { STEPS, questionCount, visibleSteps } from "./steps";

describe("bilan", () => {
  it("le nombre de questions annoncé sur la page d'accueil est le vrai", () => {
    expect(questionCount(true)).toBe(QUESTION_COUNT);
  });

  it("l'âge n'est demandé qu'une fois", () => {
    expect(visibleSteps(true).some((s) => s.id === "age")).toBe(false);
    expect(visibleSteps(false)[0].id).toBe("age");
  });

  it("le consentement santé précède toute question de santé", () => {
    const ids = STEPS.map((s) => s.id);
    const consent = ids.indexOf("consentement");
    for (const health of ["regles", "gene", "sommeil", "grignotage", "mensurations"]) {
      expect(ids.indexOf(health)).toBeGreaterThan(consent);
    }
  });

  it("aucune question de santé avant le consentement", () => {
    const before = STEPS.slice(0, STEPS.findIndex((s) => s.id === "consentement")).map((s) => s.id);
    expect(before).toEqual(["age", "objectif", "activite", "temps", "alimentation"]);
  });
});
