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
import { perMeal, proteinFactor, proteinTargets, type Answers } from "../lib/plan";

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
  | "insight"
  | "body"
  | "waist"
  | "projection"
  | "notifications"
  | "generating";

export interface Step {
  id: string;
  /** Nom court, pour la page admin (abandon par étape). */
  nom: string;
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

export { QUESTION_COUNT } from "../config";

const isQuestion = (s: Step) => !["consent", "info", "insight", "generating", "projection"].includes(s.kind);

/**
 * Micro-résultats : de simples repères tirés des réponses, sans chiffre médical inventé.
 */
const OBJECTIF_INSIGHT: Record<string, string> = {
  ventre: "pour perdre du ventre, garder son muscle compte autant que ce qu'il y a dans l'assiette. Votre plan commence par là.",
  poids: "manger moins ne suffit plus : sans muscle, le corps dépense moins. Votre plan protège votre muscle d'abord.",
  energie: "le muscle et les protéines du matin font une vraie différence sur l'énergie. Votre plan en tiendra compte.",
  forte: "préserver son muscle devient la priorité n°1, pour la force comme pour les os. Votre plan en tiendra compte.",
};
const GENE_INSIGHT: Record<string, string> = {
  bouffees: "Les bouffées de chaleur ont souvent des déclencheurs personnels (café, alcool, stress, plats épicés…). Votre journal vous aidera à repérer les vôtres.",
  sommeil: "Le sommeil tire tout le reste : énergie, fringales, moral. Votre plan prévoit des soirées qui préparent la nuit.",
  fatigue: "Quand la fatigue s'installe, des séances courtes et régulières aident plus que de grosses séances. Votre plan démarre en douceur.",
  ventre: "Le ventre change avec les hormones, même quand on mange comme avant. Protéines et renforcement sont vos deux leviers.",
  kilos: "À cette période, le corps dépense un peu moins. Garder son muscle est le meilleur moyen de ne pas subir.",
  fringales: "Les fringales du soir viennent souvent de journées trop pauvres en protéines. Votre plan les répartit mieux.",
  articulations: "Des mouvements doux et réguliers sont souvent mieux tolérés. Vos séances s'adaptent à votre niveau.",
  humeur: "L'humeur varie avec les hormones, le sommeil et l'activité. Votre journal vous aidera à y voir plus clair.",
};

/**
 * Bilan : 10 questions. D'abord les questions faciles et non médicales, puis l'accord
 * pour les données de santé, puis les questions de santé. 3 micro-résultats en chemin.
 * L'âge choisi sur la page d'accueil compte comme la question 1 (l'écran est alors sauté).
 */
export const STEPS: Step[] = [
  { id: "age", nom: "Âge", kind: "age", field: "age", title: "Quel âge avez-vous ?", subtitle: "Vos besoins en protéines et en muscle changent avec l'âge." },
  {
    id: "objectif",
    nom: "Objectif",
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
  {
    id: "repere_muscle",
    nom: "Repère : muscle",
    kind: "insight",
    title: "Bon à savoir",
    subtitle: (a) => `À ${a.age ?? 50} ans, ${OBJECTIF_INSIGHT[a.objectif ?? "forte"] ?? OBJECTIF_INSIGHT.forte}`,
  },
  {
    id: "activite",
    nom: "Activité physique",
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
    id: "temps",
    nom: "Temps disponible",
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
  {
    id: "alimentation",
    nom: "Alimentation",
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
    id: "consentement",
    nom: "Accord données de santé",
    kind: "consent",
    field: "consentementSante",
    title: "Maintenant, un peu de santé",
    subtitle: "5 questions sur votre cycle, vos symptômes et votre corps, uniquement pour adapter votre plan.",
  },
  {
    id: "regles",
    nom: "Cycle",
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
  {
    id: "gene",
    nom: "Ce qui gêne",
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
    id: "repere_gene",
    nom: "Repère : ce qui gêne",
    kind: "insight",
    title: "Vous n'êtes pas seule",
    subtitle: (a) => GENE_INSIGHT[a.gene[0] ?? "ventre"] ?? GENE_INSIGHT.ventre,
  },
  {
    id: "sommeil",
    nom: "Sommeil",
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
    nom: "Fringales du soir",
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
  { id: "mensurations", nom: "Taille et poids", kind: "body", title: "Dernière question : votre taille et votre poids", subtitle: "Pour calculer vos besoins en protéines. Jamais affiché ailleurs." },
  {
    id: "repere_proteines",
    nom: "Repère : protéines",
    kind: "insight",
    title: "Votre premier repère",
    subtitle: (a) => {
      if (!a.tailleCm || !a.poidsKg) return "Votre plan calcule vos besoins en protéines à partir de votre taille et de votre poids.";
      const jour = proteinTargets(a.tailleCm, a.poidsKg, proteinFactor(a)).jour;
      return `Environ ${jour} g de protéines par jour, soit à peu près ${perMeal(jour)} g par repas : c'est le repère de votre plan pour garder votre muscle.`;
    },
  },
  { id: "generation", nom: "Préparation du plan", kind: "generating", title: "Nous préparons votre plan" },
];

/** Numéro de question d'un écran (1 à 10) ; un écran sans question reprend le numéro de la précédente. */
export function questionNumber(index: number): number {
  return STEPS.slice(0, index + 1).filter(isQuestion).length;
}

export function isQuestionStep(s: Step): boolean {
  return isQuestion(s);
}

export function resolve(text: Step["title"] | Step["subtitle"], a: Answers): string {
  if (!text) return "";
  return typeof text === "function" ? text(a) : text;
}
