import { describe, expect, it } from "vitest";
import { estRempli, FONDATEUR, FONDATEUR_PRET, REVIEWS } from "./config";

describe("contenus de confiance", () => {
  it("considère un texte avec des [crochets] comme non rempli", () => {
    expect(estRempli("[Prénom]")).toBe(false);
    expect(estRempli("Créé avec [expert]")).toBe(false);
    expect(estRempli("   ")).toBe(false);
    expect(estRempli("Claire")).toBe(true);
  });

  it("masque la fondatrice en production tant que ses informations ne sont pas remplies", () => {
    const vide = [FONDATEUR.prenom, FONDATEUR.nom, FONDATEUR.role, FONDATEUR.raison].some((t) => !estRempli(t));
    expect(FONDATEUR_PRET).toBe(!vide);
  });

  it("ne contient aucun avis à moitié rempli", () => {
    for (const r of REVIEWS) {
      expect(estRempli(r.prenom) && estRempli(r.citation) && r.age > 0).toBe(true);
    }
  });
});
