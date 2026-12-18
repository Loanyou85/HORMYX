/**
 * Bibliothèque d'exercices HORMYX : poids du corps, une chaise, deux bouteilles d'eau.
 * Chaque exercice a deux poses (A et B) pour l'animation, une consigne en une
 * phrase et des objectifs de répétitions selon le niveau (1 à 6).
 *
 * Contenu à faire relire par un·e professionnel·le de l'activité physique adaptée
 * avant lancement.
 *
 * Convention des angles (vue de profil, la personne regarde vers la droite) :
 * - torse : 0 = vertical, + = penché en avant, -90 = allongée sur le dos (tête à gauche) ;
 * - membres : 0 = vers le bas, 90 = vers l'avant à l'horizontale, 180 = vers le haut,
 *   -90 = vers l'arrière à l'horizontale. Index [0] = côté proche, [1] = côté éloigné.
 */

export interface Pose {
  torso: number;
  thighs: [number, number];
  shins: [number, number];
  arms: [number, number];
  forearms: [number, number];
  /** Soulève tout le corps (montée sur pointes). */
  lift?: number;
}

/** Point qui reste fixe au sol. « stance » : le pied le plus bas (marche). */
export type Anchor = "foot" | "knee" | "shoulder" | "stance";
/** Accessoires dessinés : chaise sous le bassin, chaise sous les mains (assise ou dossier), bouteilles. */
export type Prop = "chair-under" | "chair-hands-seat" | "chair-hands-back" | "bottles";

export interface Exercise {
  id: string;
  name: string;
  cue: string;
  /** Objectif affiché selon le niveau. */
  target: (level: number) => string;
  a: Pose;
  b: Pose;
  anchor: Anchor;
  props?: Prop[];
  /** Exercice tenu (gainage) : l'animation respire au lieu d'aller-retour. */
  hold?: boolean;
  /** Variante plus facile / plus difficile selon le niveau. */
  variant?: (level: number) => { name: string; cue: string } | null;
}

const reps = (l1: string, l3: string, l5: string) => (level: number) =>
  `${level <= 2 ? l1 : level <= 4 ? l3 : l5} répétitions`;
const each = (l1: string, l3: string, l5: string) => (level: number) =>
  `${level <= 2 ? l1 : level <= 4 ? l3 : l5} par côté`;
const hold = () => "Tenir tout le temps de travail";

const stand: Pose = { torso: 3, thighs: [0, 0], shins: [0, 0], arms: [8, 4], forearms: [14, 10] };

export const EXERCISES: Record<string, Exercise> = {
  // ---------------- Bas du corps ----------------
  squat_chaise: {
    id: "squat_chaise",
    name: "Assis-debout sur chaise",
    cue: "Asseyez-vous lentement, poids sur les talons, puis relevez-vous en poussant dans le sol.",
    target: reps("8 à 10", "10 à 12", "12 à 15"),
    a: { ...stand, arms: [70, 70], forearms: [80, 80] },
    b: { torso: 38, thighs: [82, 82], shins: [-8, -8], arms: [85, 85], forearms: [88, 88] },
    anchor: "foot",
    props: ["chair-under"],
    variant: (l) =>
      l >= 4 ? { name: "Squat sans s'asseoir", cue: "Effleurez la chaise sans vous asseoir, puis remontez." } : null,
  },
  fente_arriere: {
    id: "fente_arriere",
    name: "Fente arrière",
    cue: "Reculez une jambe et descendez le genou vers le sol, buste droit, puis revenez.",
    target: each("6 à 8", "8 à 10", "10 à 12"),
    a: { ...stand, arms: [5, 5], forearms: [10, 10] },
    b: { torso: 4, thighs: [72, -22], shins: [-4, -82], arms: [5, 5], forearms: [10, 10] },
    anchor: "foot",
  },
  pont_fessier: {
    id: "pont_fessier",
    name: "Pont fessier",
    cue: "Allongée, pieds à plat, soulevez le bassin en serrant les fessiers, puis redescendez.",
    target: reps("10 à 12", "12 à 15", "15 à 20"),
    a: { torso: -90, thighs: [135, 135], shins: [22, 22], arms: [92, 92], forearms: [92, 92] },
    b: { torso: -116, thighs: [104, 104], shins: [-12, -12], arms: [104, 104], forearms: [104, 104] },
    anchor: "foot",
  },
  mollets: {
    id: "mollets",
    name: "Montées sur pointes",
    cue: "Montez sur la pointe des pieds, tenez une seconde, redescendez doucement.",
    target: reps("12 à 15", "15 à 20", "20 à 25"),
    a: { ...stand, arms: [40, 40], forearms: [70, 70] },
    b: { ...stand, arms: [40, 40], forearms: [70, 70], lift: 6 },
    anchor: "foot",
    props: ["chair-hands-back"],
  },
  squat_sumo: {
    id: "squat_sumo",
    name: "Squat avec bouteille",
    cue: "Pieds écartés, bouteille contre la poitrine, descendez fesses en arrière puis remontez.",
    target: reps("8 à 10", "10 à 12", "12 à 15"),
    a: { ...stand, arms: [25, 25], forearms: [150, 150] },
    b: { torso: 32, thighs: [78, 78], shins: [-10, -10], arms: [40, 40], forearms: [165, 165] },
    anchor: "foot",
    props: ["bottles"],
  },

  // ---------------- Haut du corps ----------------
  pompes_inclinees: {
    id: "pompes_inclinees",
    name: "Pompes inclinées",
    cue: "Mains sur l'assise de la chaise, corps gainé, descendez la poitrine puis repoussez.",
    target: reps("6 à 8", "8 à 10", "10 à 12"),
    a: { torso: 62, thighs: [-62, -62], shins: [-62, -62], arms: [6, 6], forearms: [6, 6] },
    b: { torso: 72, thighs: [-72, -72], shins: [-72, -72], arms: [-38, -38], forearms: [32, 32] },
    anchor: "foot",
    props: ["chair-hands-seat"],
    variant: (l) =>
      l <= 2
        ? { name: "Pompes contre le mur", cue: "Mains au mur à hauteur d'épaules, descendez la poitrine vers le mur, puis repoussez." }
        : l >= 5
          ? { name: "Pompes sur les genoux", cue: "Genoux au sol, corps aligné, descendez la poitrine puis repoussez." }
          : null,
  },
  rowing_bouteilles: {
    id: "rowing_bouteilles",
    name: "Rowing avec bouteilles",
    cue: "Buste penché, dos plat, tirez les bouteilles vers les hanches en serrant les omoplates.",
    target: reps("10 à 12", "12 à 15", "15 à 20"),
    a: { torso: 58, thighs: [12, 12], shins: [-12, -12], arms: [4, 4], forearms: [4, 4] },
    b: { torso: 58, thighs: [12, 12], shins: [-12, -12], arms: [-62, -62], forearms: [2, 2] },
    anchor: "foot",
    props: ["bottles"],
  },
  developpe_epaules: {
    id: "developpe_epaules",
    name: "Développé épaules",
    cue: "Bouteilles à hauteur d'épaules, poussez vers le plafond sans cambrer, puis redescendez.",
    target: reps("8 à 10", "10 à 12", "12 à 15"),
    a: { ...stand, arms: [72, 72], forearms: [176, 176] },
    b: { ...stand, arms: [172, 172], forearms: [176, 176] },
    anchor: "foot",
    props: ["bottles"],
  },
  elevations_frontales: {
    id: "elevations_frontales",
    name: "Élévations frontales",
    cue: "Bras presque tendus, montez les bouteilles jusqu'à hauteur d'épaules, lentement.",
    target: reps("8 à 10", "10 à 12", "12 à 15"),
    a: { ...stand, arms: [6, 6], forearms: [8, 8] },
    b: { ...stand, arms: [88, 88], forearms: [92, 92] },
    anchor: "foot",
    props: ["bottles"],
  },

  // ---------------- Gainage ----------------
  planche_genoux: {
    id: "planche_genoux",
    name: "Planche sur les genoux",
    cue: "Avant-bras au sol, genoux posés, alignez épaules, hanches et genoux. Respirez.",
    target: hold,
    a: { torso: 74, thighs: [-74, -74], shins: [-100, -100], arms: [2, 2], forearms: [90, 90] },
    b: { torso: 72, thighs: [-72, -72], shins: [-100, -100], arms: [2, 2], forearms: [90, 90] },
    anchor: "knee",
    hold: true,
    variant: (l) =>
      l >= 4 ? { name: "Planche complète", cue: "Avant-bras au sol, jambes tendues, corps aligné de la tête aux talons. Respirez." } : null,
  },
  bird_dog: {
    id: "bird_dog",
    name: "Bird dog",
    cue: "À quatre pattes, tendez un bras et la jambe opposée, dos immobile, puis changez.",
    target: each("5 à 6", "6 à 8", "8 à 10"),
    a: { torso: 80, thighs: [0, 0], shins: [-90, -90], arms: [0, 0], forearms: [0, 0] },
    b: { torso: 80, thighs: [0, -84], shins: [-90, -86], arms: [96, 0], forearms: [96, 0] },
    anchor: "knee",
  },
  dead_bug: {
    id: "dead_bug",
    name: "Dead bug",
    cue: "Sur le dos, bras et genoux levés, allongez un bras et la jambe opposée sans décoller le bas du dos.",
    target: each("5 à 6", "6 à 8", "8 à 10"),
    a: { torso: -90, thighs: [180, 180], shins: [90, 90], arms: [180, 180], forearms: [180, 180] },
    b: { torso: -90, thighs: [104, 180], shins: [100, 90], arms: [180, 266], forearms: [180, 266] },
    anchor: "shoulder",
  },

  // ---------------- Doux, échauffement, retour au calme ----------------
  marche_sur_place: {
    id: "marche_sur_place",
    name: "Marche sur place",
    cue: "Levez les genoux à votre rythme et balancez les bras.",
    target: () => "À votre rythme",
    a: { torso: 2, thighs: [62, 0], shins: [-8, 0], arms: [-28, 28], forearms: [20, 60] },
    b: { torso: 2, thighs: [0, 62], shins: [0, -8], arms: [28, -28], forearms: [60, 20] },
    anchor: "stance",
  },
  cercles_bras: {
    id: "cercles_bras",
    name: "Cercles de bras",
    cue: "Grands cercles lents vers l'arrière, épaules relâchées.",
    target: () => "Lentement",
    a: { ...stand, arms: [20, 20], forearms: [22, 22] },
    b: { ...stand, arms: [175, 175], forearms: [178, 178] },
    anchor: "foot",
  },
  ouverture_poitrine: {
    id: "ouverture_poitrine",
    name: "Ouverture de la poitrine",
    cue: "Bras devant vous, ouvrez-les vers l'arrière en gonflant la poitrine, puis revenez.",
    target: () => "Lentement",
    a: { ...stand, arms: [88, 88], forearms: [90, 90] },
    b: { torso: -4, thighs: [0, 0], shins: [0, 0], arms: [-50, -50], forearms: [-55, -55] },
    anchor: "foot",
  },
  respiration: {
    id: "respiration",
    name: "Respiration profonde",
    cue: "Inspirez en levant les bras, expirez lentement en les redescendant.",
    target: () => "4 secondes pour inspirer, 6 pour expirer",
    a: { ...stand, arms: [8, 8], forearms: [10, 10] },
    b: { ...stand, arms: [160, 160], forearms: [168, 168] },
    anchor: "foot",
  },
};

export const ex = (id: string): Exercise => {
  const e = EXERCISES[id];
  if (!e) throw new Error(`Exercice inconnu : ${id}`);
  return e;
};
