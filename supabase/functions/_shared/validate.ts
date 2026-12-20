/**
 * Validation stricte des réponses envoyées par le navigateur avant tout
 * calcul ou enregistrement (données de santé : on ne stocke que ce qui est attendu).
 */
import { emptyAnswers, type Answers, type PlanAdjustments } from "./plan.ts";

const ENUMS = {
  regles: ["regulieres", "irregulieres", "arretees_moins_1an", "arretees_plus_1an", "ne_sait_pas"],
  gene: ["ventre", "kilos", "fatigue", "sommeil", "bouffees", "fringales", "articulations", "humeur"],
  duree: ["moins_6m", "6_12m", "1_2ans", "plus"],
  essaye: ["regime", "sport", "complements", "rien"],
  objectif: ["ventre", "poids", "energie", "forte"],
  activite: ["sedentaire", "marche", "reguliere", "sportive"],
  renfo: ["jamais", "essaye", "parfois", "regulier"],
  petitDej: ["rien", "cafe", "sucre", "sale"],
  grignotage: ["jamais", "parfois", "souvent", "tous_les_soirs"],
  sommeil: ["bon", "moyen", "mauvais"],
  alimentation: ["tout", "peu_viande", "vegetarienne", "sans_lactose", "sans_gluten"],
  frein: ["temps", "infos", "motivation", "quoi_manger"],
} as const;

export class ValidationError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function oneOf<T extends string>(v: unknown, allowed: readonly T[], field: string): T {
  if (typeof v !== "string" || !allowed.includes(v as T)) throw new ValidationError(`Champ invalide : ${field}`);
  return v as T;
}

function manyOf<T extends string>(v: unknown, allowed: readonly T[], field: string, max = allowed.length): T[] {
  if (!Array.isArray(v) || v.length > max) throw new ValidationError(`Champ invalide : ${field}`);
  return [...new Set(v.map((x) => oneOf(x, allowed, field)))];
}

/** Questions retirées du bilan court : absentes chez les nouvelles inscrites, gardées si déjà répondues. */
const optional = <T>(v: unknown, read: () => T): T | null => (v === null || v === undefined ? null : read());
const optionalList = <T>(v: unknown, read: () => T[]): T[] => (v === null || v === undefined ? [] : read());

function num(v: unknown, min: number, max: number, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new ValidationError(`Champ invalide : ${field}`);
  return Math.round(v * 10) / 10;
}

export function validateAnswers(input: unknown): Answers {
  if (!isObj(input)) throw new ValidationError("Réponses manquantes");
  const a = input;
  const prenom = typeof a.prenom === "string" ? a.prenom.trim().slice(0, 30) : "";
  if (!prenom) throw new ValidationError("Champ invalide : prenom");
  if (a.consentementSante !== true) throw new ValidationError("Consentement données de santé requis");
  const rappels = isObj(a.rappels) ? a.rappels : {};
  const heure = typeof rappels.heure === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(rappels.heure) ? rappels.heure : emptyAnswers.rappels.heure;
  const temps = num(a.temps, 10, 20, "temps");
  if (![10, 15, 20].includes(temps)) throw new ValidationError("Champ invalide : temps");

  return {
    prenom,
    age: Math.round(num(a.age, 18, 100, "age")),
    consentementSante: true,
    regles: oneOf(a.regles, ENUMS.regles, "regles"),
    gene: manyOf(a.gene, ENUMS.gene, "gene", 3),
    duree: optional(a.duree, () => oneOf(a.duree, ENUMS.duree, "duree")),
    essaye: optionalList(a.essaye, () => manyOf(a.essaye, ENUMS.essaye, "essaye")),
    tailleCm: num(a.tailleCm, 130, 210, "tailleCm"),
    poidsKg: num(a.poidsKg, 35, 220, "poidsKg"),
    tourTailleCm: a.tourTailleCm === null || a.tourTailleCm === undefined ? null : num(a.tourTailleCm, 50, 180, "tourTailleCm"),
    objectif: oneOf(a.objectif, ENUMS.objectif, "objectif"),
    activite: oneOf(a.activite, ENUMS.activite, "activite"),
    renfo: oneOf(a.renfo, ENUMS.renfo, "renfo"),
    petitDej: optional(a.petitDej, () => oneOf(a.petitDej, ENUMS.petitDej, "petitDej")),
    grignotage: oneOf(a.grignotage, ENUMS.grignotage, "grignotage"),
    sommeil: oneOf(a.sommeil, ENUMS.sommeil, "sommeil"),
    alimentation: manyOf(a.alimentation, ENUMS.alimentation, "alimentation"),
    temps: temps as Answers["temps"],
    frein: optionalList(a.frein, () => manyOf(a.frein, ENUMS.frein, "frein")),
    rappels: { actives: rappels.actives === true, heure },
  };
}

export function validateAdjustments(input: unknown): PlanAdjustments {
  if (input === undefined || input === null) return {};
  if (!isObj(input)) throw new ValidationError("Ajustements invalides");
  const out: PlanAdjustments = {};
  if (input.proteinesJour !== undefined) out.proteinesJour = Math.round(num(input.proteinesJour, 40, 200, "proteinesJour") / 5) * 5;
  if (input.seancesSemaine !== undefined) out.seancesSemaine = Math.round(num(input.seancesSemaine, 1, 7, "seancesSemaine"));
  if (input.dureeSeance !== undefined) {
    const d = num(input.dureeSeance, 10, 20, "dureeSeance");
    if (![10, 15, 20].includes(d)) throw new ValidationError("Champ invalide : dureeSeance");
    out.dureeSeance = d as 10 | 15 | 20;
  }
  return out;
}
