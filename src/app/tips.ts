/**
 * Conseil du jour : une phrase, liée au profil, qui change chaque jour.
 * Contenu à faire valider par une diététicienne diplômée avant lancement.
 * Règles : pas de promesse médicale, pas de régime restrictif, ton bienveillant.
 */
import type { ProfilId } from "../lib/plan";
import { daysBetween } from "./dates";

const PAR_PROFIL: Record<ProfilId, string[]> = {
  sommeil: [
    "Un dîner pris 2 à 3 heures avant le coucher aide souvent à mieux dormir.",
    "Les jours de mauvaise nuit, la séance douce de 10 minutes compte aussi.",
    "Le café après 14 h peut encore agir le soir : essayez de le décaler au matin.",
    "Une chambre fraîche, autour de 18 °C, est plus favorable au sommeil.",
    "La lumière du jour le matin aide votre horloge interne à trouver son rythme.",
    "Écrans éteints 30 minutes avant de dormir : un petit geste qui peut changer la nuit.",
  ],
  soirees: [
    "Une collation protéinée vers 16 h (yaourt grec, fromage blanc, œuf) aide à arriver au dîner sans fringale.",
    "Un dîner avec une vraie portion de protéines rassasie plus longtemps.",
    "Si l'envie de grignoter arrive, attendez 10 minutes avec une tisane : elle passe souvent.",
    "Un déjeuner trop léger se paie souvent le soir : visez vos protéines à midi aussi.",
    "Gardez les en-cas plaisir hors de vue : on y pense moins.",
    "Manger lentement laisse au corps le temps d'envoyer le signal de satiété.",
  ],
  muscle: [
    "Chaque séance compte : c'est la régularité qui réveille le muscle, pas l'intensité.",
    "Des protéines à chaque repas aident vos muscles à profiter des séances.",
    "Montez les escaliers dès que possible : c'est du renforcement gratuit.",
    "Les courbatures légères des premiers jours sont normales et passent vite.",
    "Prenez votre temps sur la descente des mouvements : c'est là que le muscle travaille le plus.",
    "Deux bouteilles d'eau suffisent pour commencer : la charge viendra plus tard.",
  ],
  reequilibrage: [
    "Une assiette équilibrée : un quart de protéines, un quart de féculents, la moitié de légumes.",
    "Vos protéines du matin comptent autant que celles du soir.",
    "Bougez un peu après le repas : 10 minutes de marche, c'est déjà beaucoup.",
    "Le tour de taille dit souvent plus que la balance : mesurez-le une fois par semaine.",
    "Un verre d'eau avant chaque repas aide à rester bien hydratée.",
    "Les légumineuses (lentilles, pois chiches) apportent protéines et fibres.",
  ],
};

const GENERAUX = [
  "Un yaourt grec apporte environ 10 g de protéines.",
  "Deux œufs, c'est environ 12 g de protéines.",
  "Notez vos bouffées de chaleur quelques jours : des déclencheurs apparaissent souvent.",
  "Le renforcement musculaire aide aussi à garder des os solides.",
  "Une nuit difficile ? Une séance courte vaut mieux que pas de séance.",
  "Le stress pèse sur le sommeil et les fringales : 2 minutes de respiration lente aident.",
  "Pas besoin d'être parfaite : 3 gestes sur 4 jours, c'est déjà un vrai changement.",
];

export function tipOfDay(profil: ProfilId, startDay: string, today: string): string {
  const n = Math.max(0, daysBetween(startDay, today));
  const own = PAR_PROFIL[profil];
  // 2 jours sur 3 un conseil du profil, 1 jour sur 3 un conseil général
  return n % 3 === 2 ? GENERAUX[Math.floor(n / 3) % GENERAUX.length] : own[(n - Math.floor(n / 3)) % own.length];
}
