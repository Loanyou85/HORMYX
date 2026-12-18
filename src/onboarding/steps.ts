import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Armchair,
  BatteryLow,
  BedDouble,
  BicepsFlexed,
  Bike,
  Bone,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  CalendarX,
  CircleHelp,
  CircleOff,
  Clock,
  CloudMoon,
  CloudSun,
  Coffee,
  Cookie,
  Croissant,
  Drumstick,
  Dumbbell,
  Egg,
  Flame,
  Footprints,
  Leaf,
  MessagesSquare,
  MilkOff,
  Moon,
  Pill,
  RotateCcw,
  Ruler,
  Salad,
  Scale,
  Timer,
  Utensils,
  UtensilsCrossed,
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

export const BLOCKS = ["Vous", "Ce qui vous gêne", "Votre corps", "Votre quotidien", "Engagement", "Votre plan"];

export const STEPS: Step[] = [
  // Bloc 1 — Elle
  { id: "prenom", block: 0, kind: "text", field: "prenom", title: "Comment vous appelez-vous ?", subtitle: "Votre prénom, pour personnaliser votre plan." },
  { id: "age", block: 0, kind: "age", field: "age", title: (a) => `Quel âge avez-vous, ${a.prenom} ?`, subtitle: "Les besoins de votre corps évoluent avec l'âge." },
  {
    id: "consentement",
    block: 0,
    kind: "consent",
    field: "consentementSante",
    title: "Vos données de santé restent à vous",
    subtitle:
      "Pour construire votre plan, nous allons vous poser des questions sur vos règles, vos symptômes et votre corps. Ce sont des données de santé : elles demandent votre accord explicite.",
  },
  {
    id: "regles",
    block: 0,
    kind: "single",
    field: "regles",
    title: "Où en sont vos règles ?",
    options: [
      { value: "regulieres", label: "Régulières", icon: CalendarCheck },
      { value: "irregulieres", label: "Irrégulières", icon: CalendarRange },
      { value: "arretees_moins_1an", label: "Arrêtées depuis moins d'1 an", icon: CalendarX },
      { value: "arretees_plus_1an", label: "Arrêtées depuis plus d'1 an", icon: CalendarOff },
      { value: "ne_sait_pas", label: "Je ne sais pas", icon: CircleHelp },
    ],
  },
  {
    id: "info_seule",
    block: 0,
    kind: "info",
    title: "Vous n'êtes pas seule.",
    subtitle: "44 % des Françaises disent avoir pris du poids à la ménopause.",
    source: "Source : Allodocteurs",
  },

  // Bloc 2 — Ce qui la gêne
  {
    id: "gene",
    block: 1,
    kind: "multi",
    field: "gene",
    max: 3,
    title: "Qu'est-ce qui vous gêne le plus ?",
    subtitle: "Choisissez jusqu'à 3 réponses.",
    options: [
      { value: "ventre", label: "Mon ventre", icon: Ruler },
      { value: "kilos", label: "Les kilos en plus", icon: Scale },
      { value: "fatigue", label: "La fatigue", icon: BatteryLow },
      { value: "sommeil", label: "Mon sommeil", icon: Moon },
      { value: "bouffees", label: "Les bouffées de chaleur", icon: Flame },
      { value: "fringales", label: "Les fringales", icon: Cookie },
      { value: "articulations", label: "Les douleurs articulaires", icon: Bone },
      { value: "humeur", label: "Mon humeur", icon: CloudSun },
    ],
  },
  {
    id: "duree",
    block: 1,
    kind: "single",
    field: "duree",
    title: "Depuis combien de temps ?",
    options: [
      { value: "moins_6m", label: "Moins de 6 mois", icon: Clock },
      { value: "6_12m", label: "6 à 12 mois", icon: Clock },
      { value: "1_2ans", label: "1 à 2 ans", icon: Clock },
      { value: "plus", label: "Plus longtemps", icon: Clock },
    ],
  },
  {
    id: "essaye",
    block: 1,
    kind: "multi",
    field: "essaye",
    title: "Qu'avez-vous déjà essayé ?",
    subtitle: "Plusieurs réponses possibles.",
    options: [
      { value: "regime", label: "Un régime", icon: Salad },
      { value: "sport", label: "Le sport", icon: Dumbbell },
      { value: "complements", label: "Des compléments", icon: Pill },
      { value: "rien", label: "Rien pour l'instant", icon: CircleOff, exclusive: true },
    ],
  },
  {
    id: "info_volonte",
    block: 1,
    kind: "info",
    title: "Ce n'est pas votre volonté.",
    subtitle: "Après 40 ans, ce qui marchait avant ne suffit plus : il faut protéger le muscle. C'est exactement ce que votre plan va faire.",
  },

  // Bloc 3 — Son corps
  { id: "mensurations", block: 2, kind: "body", title: "Votre taille et votre poids", subtitle: "Pour calculer vos besoins en protéines. Jamais affiché ailleurs." },
  {
    id: "tour_taille",
    block: 2,
    kind: "waist",
    field: "tourTailleCm",
    title: "Votre tour de taille",
    subtitle: "Facultatif. Mesurez au niveau du nombril, sans serrer. C'est le meilleur indicateur de votre progrès.",
  },
  {
    id: "objectif",
    block: 2,
    kind: "single",
    field: "objectif",
    title: "Quel est votre objectif principal ?",
    options: [
      { value: "ventre", label: "Perdre du ventre", icon: Ruler },
      { value: "poids", label: "Perdre du poids", icon: Scale },
      { value: "energie", label: "Retrouver de l'énergie", icon: Zap },
      { value: "forte", label: "Me sentir forte", icon: BicepsFlexed },
    ],
  },

  // Bloc 4 — Son quotidien
  {
    id: "activite",
    block: 3,
    kind: "single",
    field: "activite",
    title: "Votre activité au quotidien ?",
    options: [
      { value: "sedentaire", label: "Plutôt assise", icon: Armchair },
      { value: "marche", label: "Je marche un peu", icon: Footprints },
      { value: "reguliere", label: "Activité régulière", icon: Bike },
      { value: "sportive", label: "Sport plusieurs fois par semaine", icon: Activity },
    ],
  },
  {
    id: "renfo",
    block: 3,
    kind: "single",
    field: "renfo",
    title: "Avez-vous déjà fait du renforcement musculaire ?",
    options: [
      { value: "jamais", label: "Jamais", icon: CircleOff },
      { value: "essaye", label: "J'ai essayé, puis arrêté", icon: RotateCcw },
      { value: "parfois", label: "De temps en temps", icon: CalendarDays },
      { value: "regulier", label: "Régulièrement", icon: Dumbbell },
    ],
  },
  {
    id: "petit_dej",
    block: 3,
    kind: "single",
    field: "petitDej",
    title: "Votre petit-déjeuner habituel ?",
    options: [
      { value: "rien", label: "Je ne mange pas", icon: CircleOff },
      { value: "cafe", label: "Juste un café ou un thé", icon: Coffee },
      { value: "sucre", label: "Plutôt sucré (tartines, céréales)", icon: Croissant },
      { value: "sale", label: "Plutôt salé ou protéiné", icon: Egg },
    ],
  },
  {
    id: "grignotage",
    block: 3,
    kind: "single",
    field: "grignotage",
    title: "Vous arrive-t-il de grignoter le soir ?",
    options: [
      { value: "jamais", label: "Jamais", icon: CircleOff },
      { value: "parfois", label: "Parfois", icon: Cookie },
      { value: "souvent", label: "Souvent", icon: Cookie },
      { value: "tous_les_soirs", label: "Presque tous les soirs", icon: Moon },
    ],
  },
  {
    id: "sommeil",
    block: 3,
    kind: "single",
    field: "sommeil",
    title: "Comment dormez-vous en ce moment ?",
    options: [
      { value: "bon", label: "Bien, en général", icon: BedDouble },
      { value: "moyen", label: "Moyennement", icon: CloudMoon },
      { value: "mauvais", label: "Mal, je me réveille souvent", icon: Moon },
    ],
  },
  {
    id: "alimentation",
    block: 3,
    kind: "multi",
    field: "alimentation",
    title: "Votre alimentation",
    subtitle: "Plusieurs réponses possibles.",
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
    title: "Combien de temps pouvez-vous y consacrer par jour ?",
    subtitle: "Pour votre séance. Vous pourrez changer chaque jour.",
    options: [
      { value: "10", label: "10 minutes", icon: Timer },
      { value: "15", label: "15 minutes", icon: Timer },
      { value: "20", label: "20 minutes", icon: Timer },
    ],
  },

  // Bloc 5 — Engagement
  {
    id: "frein",
    block: 4,
    kind: "multi",
    field: "frein",
    title: "Qu'est-ce qui vous a empêchée de réussir jusqu'ici ?",
    subtitle: "Plusieurs réponses possibles.",
    options: [
      { value: "temps", label: "Le manque de temps", icon: Clock },
      { value: "infos", label: "Des infos contradictoires", icon: MessagesSquare },
      { value: "motivation", label: "La motivation", icon: BatteryLow },
      { value: "quoi_manger", label: "Je ne sais pas quoi manger", icon: UtensilsCrossed },
    ],
  },
  { id: "projection", block: 4, kind: "projection", title: (a) => `${a.prenom}, voici ce qui peut changer` },
  {
    id: "rappels",
    block: 4,
    kind: "notifications",
    title: "On vous rappelle votre séance",
    subtitle: "À l'heure que vous choisissez. Un seul rappel par jour, jamais plus.",
  },

  // Bloc 6 — Le plan
  { id: "generation", block: 5, kind: "generating", title: "Nous préparons votre plan" },
];

export function resolve(text: Step["title"] | Step["subtitle"], a: Answers): string {
  if (!text) return "";
  return typeof text === "function" ? text(a) : text;
}
