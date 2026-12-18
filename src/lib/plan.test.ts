import { describe, expect, it } from "vitest";
import {
  computeLevel,
  computePlan,
  computeProfile,
  emptyAnswers,
  perMeal,
  proteinTargets,
  referenceWeight,
  type Answers,
} from "./plan";

const base: Answers = {
  ...emptyAnswers,
  prenom: "Claire",
  tailleCm: 165,
  poidsKg: 68,
  objectif: "ventre",
  activite: "marche",
  renfo: "jamais",
  sommeil: "moyen",
  grignotage: "parfois",
  temps: 15,
};

describe("protéines", () => {
  it("1,2 g/kg arrondi à 5 g", () => {
    // 68 × 1,2 = 81,6 -> 80
    expect(proteinTargets(165, 68, 1.2).jour).toBe(80);
  });
  it("IMC > 30 : poids de référence = IMC 27", () => {
    // 165 cm, 95 kg -> IMC 34,9 ; ref = 27 × 1,65² = 73,5
    expect(referenceWeight(165, 95)).toBeCloseTo(73.5, 1);
    expect(proteinTargets(165, 95, 1.2).jour).toBe(90); // 88,2 -> 90
  });
  it("IMC ≤ 30 : poids réel", () => {
    expect(referenceWeight(165, 80)).toBe(80);
  });
  it("par repas = total / 3, minimum 25 g", () => {
    expect(perMeal(60)).toBe(25);
    expect(perMeal(90)).toBe(30);
    expect(perMeal(100)).toBe(33);
  });
});

describe("profil", () => {
  it("sommeil mauvais + fatigue -> Sommeil d'abord (prioritaire)", () => {
    expect(computeProfile({ sommeil: "mauvais", gene: ["fatigue"], grignotage: "souvent", renfo: "jamais" })).toBe("sommeil");
  });
  it("grignotage fréquent -> Soirées", () => {
    expect(computeProfile({ sommeil: "bon", gene: [], grignotage: "tous_les_soirs", renfo: "jamais" })).toBe("soirees");
  });
  it("jamais de renforcement -> Muscle à réveiller", () => {
    expect(computeProfile({ sommeil: "bon", gene: [], grignotage: "parfois", renfo: "jamais" })).toBe("muscle");
  });
  it("sinon -> Rééquilibrage", () => {
    expect(computeProfile({ sommeil: "bon", gene: [], grignotage: "jamais", renfo: "parfois" })).toBe("reequilibrage");
  });
});

describe("niveau", () => {
  it("débutante par défaut", () => {
    expect(computeLevel({ activite: "sedentaire", renfo: "parfois" })).toBe("debutante");
  });
  it("intermédiaire si renforcement régulier", () => {
    expect(computeLevel({ activite: "marche", renfo: "regulier" })).toBe("intermediaire");
  });
});

describe("plan complet", () => {
  it("produit 3 priorités et respecte les ajustements", () => {
    const plan = computePlan(base);
    expect(plan.profil.id).toBe("muscle");
    expect(plan.priorites).toHaveLength(3);
    expect(plan.dureeSeance).toBe(15);
    const adj = computePlan(base, { proteinesJour: 95, seancesSemaine: 2, dureeSeance: 10 });
    expect(adj.proteinesJour).toBe(95);
    expect(adj.proteinesRepas).toBe(32);
    expect(adj.seancesSemaine).toBe(2);
  });
  it("priorités végétariennes adaptées", () => {
    const plan = computePlan({ ...base, alimentation: ["vegetarienne"] });
    expect(plan.priorites.find((p) => p.id === "proteines")?.detail).toMatch(/sans viande/);
  });
});
