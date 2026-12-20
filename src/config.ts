/**
 * Contenus pilotés par configuration.
 * RÈGLE : aucun faux avis, aucun faux chiffre, aucune fausse expertise.
 * Tant que ces listes sont vides, les sections correspondantes restent masquées.
 */

/** Bandeau de confiance : éléments VRAIS uniquement (ex. « Conçu avec une diététicienne diplômée » si c'est le cas). */
export const TRUST_ITEMS: string[] = [];

export interface Review {
  prenom: string;
  age: number;
  texte: string;
  photo?: string; // photo dont l'utilisation a été autorisée par écrit
}
/** Avis réels uniquement. */
export const REVIEWS: Review[] = [];

/** Liens réseaux sociaux (masqués tant qu'ils sont vides). */
export const SOCIAL = {
  instagram: "",
  tiktok: "",
};

export const PRICE = { amount: "12,99", label: "12,99 € / mois" };

/** Les deux offres. « max » : le programme + un coach personnel qui vient à domicile chaque jour. */
export type Offre = "mensuel" | "max";
export const OFFRES: Record<Offre, { nom: string; amount: string; value: number; unit: string; rythme: string }> = {
  mensuel: { nom: "HORMYX", amount: "12,99", value: 12.99, unit: "/ mois", rythme: "chaque mois" },
  max: { nom: "HORMYX Max", amount: "300", value: 300, unit: "/ jour", rythme: "chaque jour" },
};
export const MAX_INCLUS = [
  "Tout le programme HORMYX",
  "Un coach personnel qui vient chez vous tous les jours",
];
export const DISCLAIMER = "HORMYX est un programme de bien-être et ne remplace pas un avis médical.";
