/**
 * Aliments et idées de repas (protéines par portion : valeurs moyennes arrondies
 * d'après la table Ciqual de l'Anses). Contenu à faire valider par la diététicienne
 * partenaire avant le lancement.
 */
import type { Alimentation } from "../lib/plan";

/** Ce qui peut être incompatible avec une alimentation. */
type Tag = "viande" | "poisson" | "lactose" | "gluten";

export interface Food {
  label: string;
  g: number;
  tags: Tag[];
}

export const FOODS: Food[] = [
  { label: "2 œufs", g: 13, tags: [] },
  { label: "1 œuf", g: 6, tags: [] },
  { label: "Blanc de poulet (100 g)", g: 30, tags: ["viande"] },
  { label: "Escalope de dinde (100 g)", g: 29, tags: ["viande"] },
  { label: "Steak haché 5 % (100 g)", g: 26, tags: ["viande"] },
  { label: "Jambon (2 tranches)", g: 17, tags: ["viande"] },
  { label: "Poisson blanc (120 g)", g: 22, tags: ["poisson"] },
  { label: "Saumon (120 g)", g: 26, tags: ["poisson"] },
  { label: "Thon en boîte (100 g)", g: 25, tags: ["poisson"] },
  { label: "Sardines (1 boîte)", g: 22, tags: ["poisson"] },
  { label: "Crevettes (100 g)", g: 20, tags: ["poisson"] },
  { label: "Fromage blanc (150 g)", g: 11, tags: ["lactose"] },
  { label: "Skyr (150 g)", g: 15, tags: ["lactose"] },
  { label: "Yaourt grec (150 g)", g: 9, tags: ["lactose"] },
  { label: "Yaourt nature", g: 5, tags: ["lactose"] },
  { label: "Yaourt au soja", g: 5, tags: [] },
  { label: "Lait (250 ml)", g: 8, tags: ["lactose"] },
  { label: "Boisson au soja (250 ml)", g: 8, tags: [] },
  { label: "Fromage à pâte dure (30 g)", g: 8, tags: [] },
  { label: "Mozzarella (60 g)", g: 11, tags: ["lactose"] },
  { label: "Cottage cheese (100 g)", g: 11, tags: ["lactose"] },
  { label: "Lentilles cuites (150 g)", g: 13, tags: [] },
  { label: "Pois chiches cuits (150 g)", g: 11, tags: [] },
  { label: "Haricots rouges cuits (150 g)", g: 12, tags: [] },
  { label: "Tofu ferme (100 g)", g: 13, tags: [] },
  { label: "Tempeh (100 g)", g: 19, tags: [] },
  { label: "Edamame (100 g)", g: 11, tags: [] },
  { label: "Houmous (50 g)", g: 4, tags: [] },
  { label: "Quinoa cuit (150 g)", g: 6, tags: [] },
  { label: "Pâtes cuites (150 g)", g: 8, tags: ["gluten"] },
  { label: "Riz cuit (150 g)", g: 4, tags: [] },
  { label: "Pain complet (2 tranches)", g: 6, tags: ["gluten"] },
  { label: "Flocons d'avoine (40 g)", g: 5, tags: ["gluten"] },
  { label: "Amandes (30 g)", g: 6, tags: [] },
  { label: "Beurre de cacahuète (1 c. à soupe)", g: 4, tags: [] },
  { label: "Graines de courge (20 g)", g: 6, tags: [] },
];

export type Moment = "petit_dej" | "dejeuner" | "diner" | "collation";
export const MOMENTS: { id: Moment; label: string }[] = [
  { id: "petit_dej", label: "Petit-déj" },
  { id: "dejeuner", label: "Déjeuner" },
  { id: "diner", label: "Dîner" },
  { id: "collation", label: "Collation" },
];

export interface MealIdea {
  id: string;
  moment: Moment;
  name: string;
  g: number;
  tags: Tag[];
  courses: string[];
}

export const IDEAS: MealIdea[] = [
  { id: "fb-avoine", moment: "petit_dej", name: "Fromage blanc, flocons d'avoine et fruits rouges", g: 20, tags: ["lactose", "gluten"], courses: ["Fromage blanc", "Flocons d'avoine", "Fruits rouges (surgelés)"] },
  { id: "omelette-pain", moment: "petit_dej", name: "Omelette de 2 œufs et pain complet", g: 19, tags: ["gluten"], courses: ["Œufs", "Pain complet"] },
  { id: "skyr-noix", moment: "petit_dej", name: "Skyr, noix et une pomme", g: 19, tags: ["lactose"], courses: ["Skyr", "Noix", "Pommes"] },
  { id: "smoothie-tofu", moment: "petit_dej", name: "Smoothie tofu soyeux, banane et boisson au soja", g: 16, tags: [], courses: ["Tofu soyeux", "Bananes", "Boisson au soja"] },
  { id: "tartine-oeuf", moment: "petit_dej", name: "Œufs brouillés, avocat et galette de riz", g: 15, tags: [], courses: ["Œufs", "Avocats", "Galettes de riz"] },
  { id: "poulet-quinoa", moment: "dejeuner", name: "Poulet, quinoa et légumes rôtis", g: 38, tags: ["viande"], courses: ["Blancs de poulet", "Quinoa", "Courgettes", "Poivrons"] },
  { id: "salade-lentilles", moment: "dejeuner", name: "Salade de lentilles, œuf dur et crudités", g: 25, tags: [], courses: ["Lentilles", "Œufs", "Carottes", "Tomates"] },
  { id: "saumon-riz", moment: "dejeuner", name: "Saumon, riz et haricots verts", g: 31, tags: ["poisson"], courses: ["Pavés de saumon", "Riz", "Haricots verts"] },
  { id: "bowl-pois-chiches", moment: "dejeuner", name: "Bowl pois chiches, tofu et légumes croquants", g: 26, tags: [], courses: ["Pois chiches", "Tofu ferme", "Concombre", "Chou rouge"] },
  { id: "pates-thon", moment: "dejeuner", name: "Pâtes complètes au thon et tomates", g: 34, tags: ["poisson", "gluten"], courses: ["Pâtes complètes", "Thon en boîte", "Tomates"] },
  { id: "omelette-legumes", moment: "diner", name: "Omelette de 3 œufs aux légumes et salade verte", g: 20, tags: [], courses: ["Œufs", "Épinards", "Champignons", "Salade verte"] },
  { id: "cabillaud-patate", moment: "diner", name: "Cabillaud, patate douce et brocoli", g: 28, tags: ["poisson"], courses: ["Dos de cabillaud", "Patates douces", "Brocoli"] },
  { id: "dahl", moment: "diner", name: "Dahl de lentilles corail et riz", g: 18, tags: [], courses: ["Lentilles corail", "Lait de coco", "Riz", "Épinards"] },
  { id: "tofu-saute", moment: "diner", name: "Tofu sauté aux légumes et nouilles de riz", g: 21, tags: [], courses: ["Tofu ferme", "Nouilles de riz", "Brocoli", "Carottes"] },
  { id: "dinde-boulgour", moment: "diner", name: "Dinde, poêlée de légumes et boulgour", g: 35, tags: ["viande", "gluten"], courses: ["Escalopes de dinde", "Boulgour", "Courgettes"] },
  { id: "fb-fruit", moment: "collation", name: "Fromage blanc et un fruit", g: 11, tags: ["lactose"], courses: ["Fromage blanc", "Fruits de saison"] },
  { id: "oeufs-durs", moment: "collation", name: "2 œufs durs et tomates cerises", g: 13, tags: [], courses: ["Œufs", "Tomates cerises"] },
  { id: "edamame", moment: "collation", name: "Edamame à la fleur de sel", g: 11, tags: [], courses: ["Edamame (surgelés)"] },
  { id: "amandes-soja", moment: "collation", name: "Yaourt au soja et une poignée d'amandes", g: 11, tags: [], courses: ["Yaourts au soja", "Amandes"] },
  { id: "skyr-collation", moment: "collation", name: "Skyr et quelques noix", g: 17, tags: ["lactose"], courses: ["Skyr", "Noix"] },
];

/** Exclusions selon les réponses du bilan. */
export function excludedTags(alimentation: Alimentation[]): Set<Tag> {
  const out = new Set<Tag>();
  if (alimentation.includes("vegetarienne")) {
    out.add("viande");
    out.add("poisson");
  }
  if (alimentation.includes("sans_lactose")) out.add("lactose");
  if (alimentation.includes("sans_gluten")) out.add("gluten");
  return out;
}

export const fits = (item: { tags: Tag[] }, excluded: Set<Tag>) => item.tags.every((t) => !excluded.has(t));

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").toLowerCase();

export function searchFoods(query: string, excluded: Set<Tag>): Food[] {
  const q = fold(query.trim());
  const ok = FOODS.filter((f) => fits(f, excluded));
  return q ? ok.filter((f) => fold(f.label).includes(q)) : ok;
}

/** Liste de courses : ingrédients des idées choisies, sans doublon, dans l'ordre. */
export function shoppingList(ideaIds: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ideaIds) {
    for (const c of IDEAS.find((i) => i.id === id)?.courses ?? []) {
      const k = fold(c);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
    }
  }
  return out;
}
