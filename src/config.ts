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
  citation: string; // une seule phrase, mot pour mot, telle que l'utilisatrice l'a écrite
  resultat?: string; // résultat concret, seulement si elle l'a donné elle-même (aucune promesse médicale)
  photo?: string; // photo dont l'utilisation a été autorisée par écrit
}
/**
 * « Elles ont testé HORMYX » : retours RÉELS de vos utilisatrices actuelles, avec leur accord écrit.
 * Aucun faux avis. Tant que la liste est vide, le bloc est masqué en production.
 * Pour en ajouter un, décommentez une ligne et remplacez TOUS les crochets par les vraies informations.
 */
export const REVIEWS: Review[] = [
  // { prenom: "[Prénom]", age: 0 /* [âge réel] */, citation: "[sa phrase, mot pour mot]", resultat: "[résultat concret qu'elle a donné, sinon supprimer cette clé]" },
  // { prenom: "[Prénom]", age: 0 /* [âge réel] */, citation: "[sa phrase, mot pour mot]", resultat: "[résultat concret qu'elle a donné, sinon supprimer cette clé]" },
  // { prenom: "[Prénom]", age: 0 /* [âge réel] */, citation: "[sa phrase, mot pour mot]", resultat: "[résultat concret qu'elle a donné, sinon supprimer cette clé]" },
];

/**
 * Photos de vraies femmes de 45 à 60 ans, avec droit à l'image signé. [À REMPLIR]
 * Mettre le fichier dans public/photos/ (format .webp ou .jpg, 1200 px de large max) et son chemin ici.
 * Vide = emplacement masqué en production.
 */
export const PHOTOS: Record<"hero" | "probleme", { src: string; alt: string }> = {
  hero: { src: "", alt: "" },
  probleme: { src: "", alt: "" },
};

/**
 * « Qui est derrière HORMYX » et la ligne « Créé par … » du premier écran.
 * Vraie personne uniquement, aucun titre ni diplôme inventé. [À REMPLIR]
 * Tant qu'un champ contient encore des [crochets], la section et la ligne sont masquées en production.
 */
export const FONDATEUR = {
  prenom: "[Prénom]",
  nom: "[Nom]",
  role: "[rôle, ex. fondatrice de HORMYX]", // un diplôme seulement s'il est réel et vérifiable
  photo: "", // photo carrée dans public/photos/, ex. "/photos/fondatrice.webp" (sans photo : cercle avec l'initiale)
  raison: "[raison personnelle réelle]", // suite de « J'ai créé HORMYX parce que … »
  // Suite de « Le programme a été construit avec … ». Uniquement si c'est vrai ; sinon mettez "" et la phrase disparaît.
  expert: "[nom et métier de l'expert : diététicienne, coach APA, médecin… uniquement si c'est vrai]",
  complement: "", // 3e phrase facultative, à la première personne
};

/** Vrai quand le texte est rempli : non vide et sans [crochets] à remplir. */
export function estRempli(texte: string): boolean {
  return texte.trim() !== "" && !/\[[^\]]*\]/.test(texte);
}

/** La fondatrice n'apparaît que si tous ses champs obligatoires sont remplis (l'expert est facultatif). */
export const FONDATEUR_PRET =
  estRempli(FONDATEUR.prenom) &&
  estRempli(FONDATEUR.nom) &&
  estRempli(FONDATEUR.role) &&
  estRempli(FONDATEUR.raison) &&
  (FONDATEUR.expert.trim() === "" || estRempli(FONDATEUR.expert)) &&
  (FONDATEUR.complement.trim() === "" || estRempli(FONDATEUR.complement));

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
