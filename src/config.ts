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

/** Nombre de questions du bilan (vérifié par un test contre la liste réelle des étapes). */
export const QUESTION_COUNT = 10;
export const DISCLAIMER = "HORMYX est un programme de bien-être et ne remplace pas un avis médical.";
