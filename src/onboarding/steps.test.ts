import { describe, expect, it } from "vitest";
import { emptyAnswers } from "../lib/plan";
import { QUESTION_COUNT, STEPS, isQuestionStep, questionNumber, resolve } from "./steps";

const HEALTH = ["regles", "gene", "sommeil", "grignotage", "mensurations"];

describe("bilan", () => {
  it("annonce exactement le nombre réel de questions", () => {
    expect(STEPS.filter(isQuestionStep)).toHaveLength(QUESTION_COUNT);
    expect(QUESTION_COUNT).toBeGreaterThanOrEqual(8);
    expect(QUESTION_COUNT).toBeLessThanOrEqual(10);
    expect(questionNumber(STEPS.length - 1)).toBe(QUESTION_COUNT);
  });

  it("commence par l'âge (question 1, posée sur la page d'accueil)", () => {
    expect(STEPS[0].id).toBe("age");
    expect(questionNumber(0)).toBe(1);
  });

  it("demande l'accord AVANT toute question de santé", () => {
    const consent = STEPS.findIndex((s) => s.kind === "consent");
    expect(consent).toBeGreaterThan(0);
    for (const id of HEALTH) expect(STEPS.findIndex((s) => s.id === id)).toBeGreaterThan(consent);
    // Avant l'accord : uniquement des questions non médicales.
    const before = STEPS.slice(0, consent).map((s) => s.field);
    expect(before.some((f) => ["regles", "gene", "sommeil", "grignotage", "tailleCm", "poidsKg"].includes(f as string))).toBe(false);
  });

  it("ne demande plus le prénom", () => {
    expect(STEPS.some((s) => s.field === "prenom")).toBe(false);
  });

  it("micro-résultats : texte sans promesse médicale ni chiffre inventé", () => {
    const a = { ...emptyAnswers, age: 47, objectif: "ventre" as const, gene: ["bouffees" as const], tailleCm: 165, poidsKg: 74 };
    const textes = STEPS.filter((s) => s.kind === "insight").map((s) => resolve(s.subtitle, a));
    expect(textes).toHaveLength(3);
    expect(textes[0]).toContain("À 47 ans");
    for (const t of textes) expect(t).not.toMatch(/guéri|supprim|kg en moins|perdre \d|%/i);
    // Le repère protéines vient du calcul du plan, pas d'un chiffre écrit à la main.
    expect(textes[2]).toMatch(/Environ \d+ g de protéines par jour/);
  });
});
