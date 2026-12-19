import { describe, expect, it } from "vitest";
import { excludedTags, fits, FOODS, IDEAS, MOMENTS, searchFoods, shoppingList } from "./foods";

describe("aliments et idées de repas", () => {
  it("une végétarienne ne voit ni viande ni poisson", () => {
    const ex = excludedTags(["vegetarienne"]);
    expect(IDEAS.filter((i) => fits(i, ex)).some((i) => i.tags.includes("viande") || i.tags.includes("poisson"))).toBe(false);
    expect(searchFoods("poulet", ex)).toEqual([]);
  });

  it("chaque moment garde des idées, même avec toutes les restrictions", () => {
    const ex = excludedTags(["vegetarienne", "sans_lactose", "sans_gluten"]);
    for (const m of MOMENTS) expect(IDEAS.filter((i) => i.moment === m.id && fits(i, ex)).length).toBeGreaterThanOrEqual(2);
  });

  it("recherche sans accents ni majuscules", () => {
    expect(searchFoods("OEUF", new Set()).map((f) => f.label)).toContain("2 œufs");
    expect(searchFoods("pates", new Set()).map((f) => f.label)).toContain("Pâtes cuites (150 g)");
    expect(searchFoods("", new Set()).length).toBe(FOODS.length);
  });

  it("liste de courses sans doublon", () => {
    const list = shoppingList(["salade-lentilles", "omelette-legumes", "oeufs-durs"]);
    expect(list.filter((x) => x === "Œufs")).toHaveLength(1);
    expect(list).toContain("Lentilles");
  });

  it("identifiants uniques et protéines plausibles", () => {
    expect(new Set(IDEAS.map((i) => i.id)).size).toBe(IDEAS.length);
    for (const f of [...FOODS, ...IDEAS]) expect(f.g).toBeGreaterThan(0);
  });
});
