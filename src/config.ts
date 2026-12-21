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
/** Avis réels uniquement, avec accord écrit de la personne. [À REMPLIR] */
export const REVIEWS: Review[] = [];

/**
 * Photos de vraies femmes de 45 à 60 ans, avec droit à l'image signé. [À REMPLIR]
 * Mettre le fichier dans public/photos/ (format .webp ou .jpg, 1200 px de large max) et son chemin ici.
 * Vide = emplacement masqué en production.
 */
export const PHOTOS: Record<"hero" | "probleme", { src: string; alt: string }> = {
  hero: { src: "", alt: "" },
  probleme: { src: "", alt: "" },
};

/** « Qui est derrière HORMYX » : vraie personne uniquement, aucun titre ni diplôme inventé. [À REMPLIR] Vide = section masquée. */
export const FONDATEUR = {
  nom: "",
  role: "", // ex. « Fondatrice » ; un diplôme seulement s'il est réel et vérifiable
  photo: "", // chemin dans public/photos/
  histoire: "", // 3 lignes maximum
};

/** Montre les emplacements [À REMPLIR] : en développement, ou sur un aperçu Vercel avec VITE_AFFICHER_EMPLACEMENTS=true. */
export const SHOW_PLACEHOLDERS = import.meta.env.DEV || import.meta.env.VITE_AFFICHER_EMPLACEMENTS === "true";

/** Liens réseaux sociaux (masqués tant qu'ils sont vides). */
export const SOCIAL = {
  instagram: "",
  tiktok: "",
};

export const PRICE = { amount: "12,99", label: "12,99 € / mois" };

/** Nombre de questions du bilan (vérifié par un test contre la liste réelle des étapes). */
export const QUESTION_COUNT = 10;
export const DISCLAIMER = "HORMYX est un programme de bien-être et ne remplace pas un avis médical.";
