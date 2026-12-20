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

export interface Founder {
  nom: string;
  /** Ex. « Fondateur » ou « Diététicienne diplômée » : uniquement un titre réel. */
  role: string;
  /** 2 à 4 phrases : pourquoi HORMYX existe. */
  histoire: string;
  photo?: string; // ex. "/fondateur.jpg" dans public/
}
/**
 * Section « Qui est derrière HORMYX » de la page d'accueil, masquée tant que c'est null.
 * Exemple à adapter : { nom: "Prénom Nom", role: "Fondateur", histoire: "J'ai créé HORMYX après avoir vu ma mère…", photo: "/fondateur.jpg" }
 */
export const FOUNDER: Founder | null = null;

/** Liens réseaux sociaux (masqués tant qu'ils sont vides). */
export const SOCIAL = {
  instagram: "",
  tiktok: "",
};

export const PRICE = { amount: "12,99", label: "12,99 € / mois" };
export const DISCLAIMER = "HORMYX est un programme de bien-être et ne remplace pas un avis médical.";
