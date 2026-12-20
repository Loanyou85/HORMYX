import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  BatteryLow,
  BedDouble,
  BicepsFlexed,
  Bike,
  Bone,
  CalendarCheck,
  CalendarOff,
  CalendarRange,
  CalendarX,
  CircleHelp,
  CircleOff,
  CloudMoon,
  CloudSun,
  Cookie,
  Drumstick,
  Dumbbell,
  Flame,
  Footprints,
  Leaf,
  MilkOff,
  Moon,
  RotateCcw,
  Ruler,
  Scale,
  Timer,
  Utensils,
  WheatOff,
  Zap,
} from "lucide-react";
import type { Answers } from "../lib/plan";

export interface Option {
  value: string;
  label: string;
  icon?: LucideIcon;
  /** Sélectionner cette option désélectionne toutes les autres (ex. « Rien »). */
  exclusive?: boolean;
  /** Une seule option par groupe (ex. base alimentaire). */
  group?: string;
  /** Réponses enregistrées par ce choix (une question qui renseigne plusieurs champs). */
  sets?: Partial<Answers>;
}

export type StepKind =
  | "text"
  | "age"
  | "consent"
  | "single"
  | "multi"
  | "info"
  | "body"
  | "waist"
  | "projection"
  | "notifications"
  | "generating";

export interface Step {
  id: string;
  block: number;
  kind: StepKind;
  title: string | ((a: Answers) => string);
  subtitle?: string | ((a: Answers) => string);
  field?: keyof Answers;
  options?: Option[];
  max?: number;
  numeric?: boolean;
  source?: string;
  cta?: string;
}

export const BLOCKS = ["Vous", "Ce qui vous gêne", "Votre corps", "Votre quotidien", "Votre plan"];

/**
 * Bilan court (13 écrans) : seules les questions qui changent le plan ou les conseils.
 * Les autres informations (tour de taille, rappels) se renseignent ensuite dans l'app.
 */
export const STEPS: Step[] = [
  // Bloc 1 — Vous
  { id: "prenom", block: 0, kind: "text", field: "prenom", title: "Comment vous appelez-vous ?", subtitle: "Votre prénom, pour personnaliser votre plan." },
  { id: "age", block: 0, kind: "age", field: "age", title: (a) => `Quel âge avez-vous, ${a.prenom} ?`, subtitle: "Vos besoins en protéines et en muscle changent avec l'âge." },
  {
    id: "consentement",
    block: 0,
    kind: "consent",
    field: "consentementSante",
    title: "Vos données de santé restent à vous",
    subtitle:
      "Quelques questions sur votre cycle, vos symptômes et votre corps vont adapter votre plan. Ce sont des données de santé : elles demandent votre accord explicite.",
  },
  {
    id: "regles",
    block: 0,
    kind: "single",
    field: "regles",
    title: "Où en êtes-vous de votre cycle ?",
    subtitle: "Chaque étape de la (péri)ménopause demande des ajustements différents.",
    options: [
      { value: "regulieres", label: "Règles encore régulières", icon: CalendarCheck },
      { value: "irregulieres", label: "Règles irrégulières ou plus rares", icon: CalendarRange },
      { value: "arretees_moins_1an", label: "Plus de règles depuis moins d'1 an", icon: CalendarX },
      { value: "arretees_plus_1an", label: "Plus de règles depuis plus d'1 an", icon: CalendarOff },
      { value: "ne_sait_pas", label: "Je ne sais pas (traitement, stérilet, chirurgie…)", icon: CircleHelp },
    ],
  },

  // Bloc 2 — Ce qui vous gêne
  {
    id: "gene",
    block: 1,
    kind: "multi",
    field: "gene",
    max: 3,
    title: "Qu'est-ce qui vous gêne le plus en ce moment ?",
    subtitle: "Jusqu'à 3 réponses : votre plan commencera par là.",
    options: [
      { value: "ventre", label: "Le ventre qui s'arrondit", icon: Ruler },
      { value: "kilos", label: "Des kilos qui s'installent", icon: Scale },
      { value: "fatigue", label: "La fatigue", icon: BatteryLow },
      { value: "sommeil", label: "Les nuits agitées", icon: Moon },
      { value: "bouffees", label: "Les bouffées de chaleur", icon: Flame },
      { value: "fringales", label: "Les fringales", icon: Cookie },
      { value: "articulations", label: "Les douleurs articulaires", icon: Bone },
      { value: "humeur", label: "L'humeur en dents de scie", icon: CloudSun },
    ],
  },
  {
    id: "info_volonte",
    block: 1,
    kind: "info",
    title: "Ce n'est pas votre volonté.",
    subtitle:
      "Avec la baisse des hormones, le corps perd du muscle plus vite et stocke davantage au niveau du ventre. Manger moins ne suffit plus : il faut protéger votre muscle. C'est ce que votre plan va faire.",
  },

  // Bloc 3 — Votre corps
  { id: "mensurations", block: 2, kind: "body", title: "Votre taille et votre poids", subtitle: "Pour calculer vos besoins en protéines. Jamais affiché ailleurs." },
  {
    id: "objectif",
    block: 2,
    kind: "single",
    field: "objectif",
    title: "Votre objectif n°1 ?",
    options: [
      { value: "ventre", label: "Perdre du ventre", icon: Ruler },
      { value: "poids", label: "Perdre du poids", icon: Scale },
      { value: "energie", label: "Retrouver de l'énergie", icon: Zap },
      { value: "forte", label: "Me sentir forte, garder des os solides", icon: BicepsFlexed },
    ],
  },

  // Bloc 4 — Votre quotidien
  {
    id: "activite",
    block: 3,
    kind: "single",
    field: "renfo",
    title: "Côté activité physique, vous en êtes où ?",
    subtitle: "Pour démarrer au bon niveau, sans vous blesser.",
    options: [
      { value: "peu", label: "Peu d'activité en ce moment", icon: Armchair, sets: { activite: "sedentaire", renfo: "jamais" } },
      { value: "marche", label: "Je marche, sans renforcement", icon: Footprints, sets: { activite: "marche", renfo: "jamais" } },
      { value: "arrete", label: "J'ai fait du renforcement, puis arrêté", icon: RotateCcw, sets: { activite: "marche", renfo: "essaye" } },
      { value: "parfois", label: "Sport ou renforcement de temps en temps", icon: Bike, sets: { activite: "reguliere", renfo: "parfois" } },
      { value: "regulier", label: "Renforcement plusieurs fois par semaine", icon: Dumbbell, sets: { activite: "sportive", renfo: "regulier" } },
    ],
  },
  {
    id: "sommeil",
    block: 3,
    kind: "single",
    field: "sommeil",
    title: "Et vos nuits, en ce moment ?",
    options: [
      { value: "bon", label: "Je dors plutôt bien", icon: BedDouble },
      { value: "moyen", label: "Moyennement, je me réveille parfois", icon: CloudMoon },
      { value: "mauvais", label: "Mal : réveils, chaleurs, nuits courtes", icon: Moon },
    ],
  },
  {
    id: "grignotage",
    block: 3,
    kind: "single",
    field: "grignotage",
    title: "Les fringales du soir, ça vous parle ?",
    options: [
      { value: "jamais", label: "Pas vraiment", icon: CircleOff },
      { value: "parfois", label: "De temps en temps", icon: Cookie },
      { value: "souvent", label: "Souvent", icon: Cookie },
      { value: "tous_les_soirs", label: "Presque tous les soirs", icon: Moon },
    ],
  },
  {
    id: "alimentation",
    block: 3,
    kind: "multi",
    field: "alimentation",
    title: "Votre alimentation",
    subtitle: "Pour des idées de repas qui vous ressemblent. Plusieurs réponses possibles.",
    options: [
      { value: "tout", label: "Je mange de tout", icon: Utensils, group: "base" },
      { value: "peu_viande", label: "Peu de viande", icon: Drumstick, group: "base" },
      { value: "vegetarienne", label: "Végétarienne", icon: Leaf, group: "base" },
      { value: "sans_lactose", label: "Sans lactose", icon: MilkOff },
      { value: "sans_gluten", label: "Sans gluten", icon: WheatOff },
    ],
  },
  {
    id: "temps",
    block: 3,
    kind: "single",
    field: "temps",
    numeric: true,
    title: "Combien de temps par jour pour votre séance ?",
    subtitle: "À la maison, sans matériel. Vous pourrez changer chaque jour.",
    options: [
      { value: "10", label: "10 minutes", icon: Timer },
      { value: "15", label: "15 minutes", icon: Timer },
      { value: "20", label: "20 minutes", icon: Timer },
    ],
  },

  // Bloc 5 — Votre plan
  { id: "projection", block: 4, kind: "projection", title: (a) => `${a.prenom}, voici ce qui peut changer` },
  { id: "generation", block: 4, kind: "generating", title: "Nous préparons votre plan" },
];

export function resolve(text: Step["title"] | Step["subtitle"], a: Answers): string {
  if (!text) return "";
  return typeof text === "function" ? text(a) : text;
}
