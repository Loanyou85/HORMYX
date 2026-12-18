// FICHIER GÉNÉRÉ par scripts/sync-shared.mjs depuis src/lib/plan.ts : ne pas modifier ici.
/**
 * Calcul du plan HORMYX.
 *
 * Code pur (aucune dépendance au navigateur) : il sera exécuté côté serveur
 * (Supabase Edge Function) à l'étape 2. Le front l'utilise en attendant pour
 * afficher le plan sans compte.
 *
 * Règles (cf. cahier des charges, section 6) :
 * - Protéines/jour = 1,2 à 1,3 g × poids de référence, arrondi à 5 g.
 *   Si IMC > 30, poids de référence = poids correspondant à un IMC de 27.
 * - Par repas = total / 3, minimum 25 g.
 * - Aucun objectif calorique.
 */

export type Regles = "regulieres" | "irregulieres" | "arretees_moins_1an" | "arretees_plus_1an" | "ne_sait_pas";
export type Gene =
  | "ventre"
  | "kilos"
  | "fatigue"
  | "sommeil"
  | "bouffees"
  | "fringales"
  | "articulations"
  | "humeur";
export type Duree = "moins_6m" | "6_12m" | "1_2ans" | "plus";
export type Essaye = "regime" | "sport" | "complements" | "rien";
export type Objectif = "ventre" | "poids" | "energie" | "forte";
export type Activite = "sedentaire" | "marche" | "reguliere" | "sportive";
export type Renfo = "jamais" | "essaye" | "parfois" | "regulier";
export type PetitDej = "rien" | "cafe" | "sucre" | "sale";
export type Grignotage = "jamais" | "parfois" | "souvent" | "tous_les_soirs";
export type Sommeil = "bon" | "moyen" | "mauvais";
export type Alimentation = "tout" | "peu_viande" | "vegetarienne" | "sans_lactose" | "sans_gluten";
export type Temps = 10 | 15 | 20;
export type Frein = "temps" | "infos" | "motivation" | "quoi_manger";

export interface Answers {
  prenom: string;
  age: number;
  consentementSante: boolean;
  regles: Regles | null;
  gene: Gene[];
  duree: Duree | null;
  essaye: Essaye[];
  tailleCm: number | null;
  poidsKg: number | null;
  tourTailleCm: number | null;
  objectif: Objectif | null;
  activite: Activite | null;
  renfo: Renfo | null;
  petitDej: PetitDej | null;
  grignotage: Grignotage | null;
  sommeil: Sommeil | null;
  alimentation: Alimentation[];
  temps: Temps | null;
  frein: Frein[];
  rappels: { actives: boolean; heure: string };
}

export const emptyAnswers: Answers = {
  prenom: "",
  age: 50,
  consentementSante: false,
  regles: null,
  gene: [],
  duree: null,
  essaye: [],
  tailleCm: null,
  poidsKg: null,
  tourTailleCm: null,
  objectif: null,
  activite: null,
  renfo: null,
  petitDej: null,
  grignotage: null,
  sommeil: null,
  alimentation: [],
  temps: null,
  frein: [],
  rappels: { actives: false, heure: "18:30" },
};

export type ProfilId = "sommeil" | "soirees" | "muscle" | "reequilibrage";
export type Niveau = "debutante" | "intermediaire";

export interface Priorite {
  id: string;
  titre: string;
  detail: string;
}

export interface Plan {
  profil: { id: ProfilId; nom: string; description: string };
  imc: number;
  poidsReference: number;
  facteurProteines: number;
  proteinesJour: number;
  proteinesRepas: number;
  niveau: Niveau;
  seancesSemaine: number;
  dureeSeance: Temps;
  priorites: Priorite[];
}

/** Ajustements que l'utilisatrice peut faire elle-même (« Ajuster »). */
export interface PlanAdjustments {
  proteinesJour?: number;
  seancesSemaine?: number;
  dureeSeance?: Temps;
}

export const PROFILS: Record<ProfilId, { nom: string; description: string }> = {
  sommeil: {
    nom: "Sommeil d'abord",
    description:
      "Votre énergie passe par vos nuits. On commence par des séances courtes et des soirées qui préparent le sommeil.",
  },
  soirees: {
    nom: "Soirées à reprendre en main",
    description:
      "Le soir est votre moment fragile. Des repas plus rassasiants dans la journée et une collation à 16 h vont changer la donne.",
  },
  muscle: {
    nom: "Muscle à réveiller",
    description:
      "Votre priorité : remettre vos muscles au travail, en douceur et sans matériel. C'est le meilleur allié de votre ventre.",
  },
  reequilibrage: {
    nom: "Rééquilibrage",
    description:
      "Vous avez déjà de bonnes bases. On ajuste vos assiettes et on structure vos séances pour protéger votre muscle.",
  },
};

const round5 = (n: number) => Math.round(n / 5) * 5;

export function computeImc(tailleCm: number, poidsKg: number): number {
  const m = tailleCm / 100;
  return poidsKg / (m * m);
}

export function referenceWeight(tailleCm: number, poidsKg: number): number {
  const imc = computeImc(tailleCm, poidsKg);
  if (imc > 30) {
    const m = tailleCm / 100;
    return 27 * m * m;
  }
  return poidsKg;
}

/** 1,3 g/kg si elle vise la force ou pratique déjà le renforcement, 1,2 g/kg sinon. */
export function proteinFactor(a: Pick<Answers, "objectif" | "renfo">): number {
  return a.objectif === "forte" || a.renfo === "regulier" || a.renfo === "parfois" ? 1.3 : 1.2;
}

export function proteinTargets(tailleCm: number, poidsKg: number, facteur: number) {
  const ref = referenceWeight(tailleCm, poidsKg);
  const jour = round5(ref * facteur);
  return { poidsReference: ref, jour, repas: perMeal(jour) };
}

export function perMeal(jour: number): number {
  return Math.max(25, Math.round(jour / 3));
}

export function computeLevel(a: Pick<Answers, "activite" | "renfo">): Niveau {
  const pratique = a.renfo === "parfois" || a.renfo === "regulier";
  const active = a.activite === "reguliere" || a.activite === "sportive";
  if (a.renfo === "regulier") return "intermediaire";
  return pratique && active ? "intermediaire" : "debutante";
}

export function computeProfile(a: Pick<Answers, "sommeil" | "gene" | "grignotage" | "renfo">): ProfilId {
  if (a.sommeil === "mauvais" && a.gene.includes("fatigue")) return "sommeil";
  if (a.grignotage === "souvent" || a.grignotage === "tous_les_soirs") return "soirees";
  if (a.renfo === "jamais") return "muscle";
  return "reequilibrage";
}

export function computePriorities(a: Answers, proteinesRepas: number, profil: ProfilId): Priorite[] {
  const vege = a.alimentation.includes("vegetarienne");
  const candidates: Priorite[] = [];

  candidates.push({
    id: "proteines",
    titre: `${proteinesRepas} g de protéines à chaque repas`,
    detail: vege
      ? "Œufs, laitages, tofu, lentilles : on vous montre comment y arriver sans viande."
      : "Le geste n°1 pour garder votre muscle. Le scan d'assiette vous dit où vous en êtes.",
  });

  if (profil === "sommeil" || a.gene.includes("sommeil")) {
    candidates.push({
      id: "sommeil",
      titre: "Des soirées qui préparent la nuit",
      detail: "Pas de café après 14 h, dîner plus tôt, et des séances allégées les jours de fatigue.",
    });
  }
  if (profil === "soirees" || a.gene.includes("fringales")) {
    candidates.push({
      id: "collation",
      titre: "Une vraie collation à 16 h",
      detail: "Protéinée et rassasiante, pour arriver au dîner sans fringale.",
    });
  }
  if (a.gene.includes("bouffees")) {
    candidates.push({
      id: "declencheurs",
      titre: "Repérer vos déclencheurs",
      detail: "10 secondes par jour dans le journal pour voir ce qui précède vos bouffées de chaleur.",
    });
  }
  candidates.push({
    id: "renfo",
    titre: "Renforcement, même court",
    detail: "Vos séances sont pensées pour réveiller les grands muscles : cuisses, fessiers, dos.",
  });
  if (a.objectif === "ventre" || a.gene.includes("ventre")) {
    candidates.push({
      id: "tour_taille",
      titre: "Suivre votre tour de taille",
      detail: "Plus parlant que la balance : on le mesure une fois par semaine.",
    });
  }
  if (a.petitDej === "rien" || a.petitDej === "cafe" || a.petitDej === "sucre") {
    candidates.push({
      id: "petit_dej",
      titre: "Un petit-déjeuner qui tient",
      detail: "Ajouter des protéines le matin limite les fringales de la journée.",
    });
  }

  const order: Record<ProfilId, string[]> = {
    sommeil: ["sommeil", "proteines", "renfo", "declencheurs", "collation", "tour_taille", "petit_dej"],
    soirees: ["collation", "proteines", "renfo", "petit_dej", "sommeil", "declencheurs", "tour_taille"],
    muscle: ["renfo", "proteines", "tour_taille", "declencheurs", "collation", "sommeil", "petit_dej"],
    reequilibrage: ["proteines", "renfo", "tour_taille", "declencheurs", "petit_dej", "collation", "sommeil"],
  };
  return order[profil]
    .map((id) => candidates.find((c) => c.id === id))
    .filter((c): c is Priorite => Boolean(c))
    .slice(0, 3);
}

export function computePlan(a: Answers, adj: PlanAdjustments = {}): Plan {
  if (!a.tailleCm || !a.poidsKg) throw new Error("Taille et poids requis");
  const facteur = proteinFactor(a);
  const targets = proteinTargets(a.tailleCm, a.poidsKg, facteur);
  const profilId = computeProfile(a);
  const niveau = computeLevel(a);
  const proteinesJour = adj.proteinesJour ?? targets.jour;
  const proteinesRepas = perMeal(proteinesJour);
  const fatiguee = profilId === "sommeil";

  return {
    profil: { id: profilId, ...PROFILS[profilId] },
    imc: Math.round(computeImc(a.tailleCm, a.poidsKg) * 10) / 10,
    poidsReference: Math.round(targets.poidsReference),
    facteurProteines: facteur,
    proteinesJour,
    proteinesRepas,
    niveau,
    seancesSemaine: adj.seancesSemaine ?? (niveau === "intermediaire" && !fatiguee ? 4 : 3),
    dureeSeance: adj.dureeSeance ?? a.temps ?? 15,
    priorites: computePriorities(a, proteinesRepas, profilId),
  };
}
