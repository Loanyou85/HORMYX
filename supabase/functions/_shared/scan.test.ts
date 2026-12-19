import { describe, expect, it } from "vitest";
import { buildUserText, checkImage, normalizeScan, SCAN_SCHEMA, SYSTEM_PROMPT } from "./scan";

describe("scan d'assiette", () => {
  it("borne et nettoie la réponse du modèle", () => {
    expect(normalizeScan({ est_un_repas: true, plat: "  Omelette   salade ", proteines_g: 23.6, legumes: "oui", conseil: "Bravo." })).toEqual({
      est_un_repas: true,
      plat: "Omelette salade",
      proteines_g: 24,
      legumes: "oui",
      conseil: "Bravo.",
    });
    expect(normalizeScan({ est_un_repas: true, plat: "x", proteines_g: 900, legumes: "peu", conseil: "c" })?.proteines_g).toBe(200);
    expect(normalizeScan({ est_un_repas: true, plat: "x", proteines_g: -3, legumes: "peu", conseil: "c" })?.proteines_g).toBe(0);
  });

  it("rejette une réponse incomplète ou invalide", () => {
    expect(normalizeScan(null)).toBeNull();
    expect(normalizeScan({ est_un_repas: true, plat: "x", proteines_g: 10, legumes: "beaucoup", conseil: "c" })).toBeNull();
    expect(normalizeScan({ est_un_repas: true, plat: "", proteines_g: 10, legumes: "oui", conseil: "c" })).toBeNull();
    expect(normalizeScan({ est_un_repas: true, plat: "x", proteines_g: "dix", legumes: "oui", conseil: "c" })).toBeNull();
  });

  it("met à zéro une photo qui n'est pas un repas", () => {
    const r = normalizeScan({ est_un_repas: false, plat: "Photo non reconnue", proteines_g: 12, legumes: "oui", conseil: "Reprenez la photo." });
    expect(r).toMatchObject({ est_un_repas: false, proteines_g: 0, legumes: "non" });
  });

  it("contrôle la photo envoyée", () => {
    expect(checkImage("", "image/jpeg")).toBe("Photo manquante");
    expect(checkImage("abcd", "image/gif")).toBe("Format de photo non pris en charge");
    expect(checkImage("data:image/jpeg;base64,abcd", "image/jpeg")).toBe("Photo illisible");
    expect(checkImage("A".repeat(2_100_000), "image/jpeg")).toBe("Photo trop lourde");
    expect(checkImage("abcd", "image/jpeg")).toEqual({ data: "abcd", mediaType: "image/jpeg" });
  });

  it("donne le repère et l'alimentation, sans donnée identifiante", () => {
    const t = buildUserText(30, ["vegetarienne", "sans_lactose"]);
    expect(t).toContain("30 g");
    expect(t).toContain("végétarienne");
    expect(t).toContain("sans lactose");
    expect(buildUserText(25, [])).toContain("mange de tout");
  });

  it("schéma strict et consigne conforme aux règles HORMYX", () => {
    expect(SCAN_SCHEMA.additionalProperties).toBe(false);
    expect([...SCAN_SCHEMA.required].sort()).toEqual(Object.keys(SCAN_SCHEMA.properties).sort());
    expect(SYSTEM_PROMPT).toMatch(/Jamais de calories/);
    expect(SYSTEM_PROMPT).toMatch(/complément alimentaire/);
    expect(SYSTEM_PROMPT).not.toMatch(/diététicien/i);
  });
});
