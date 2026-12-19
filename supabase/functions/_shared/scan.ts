/**
 * Scan d'assiette : consigne, format de réponse attendu et contrôle du résultat.
 * Sans dépendance (testé avec vitest côté Node).
 */

export const SCANS_PER_DAY = 15;
export const MAX_IMAGE_BYTES = 1_500_000; // photo déjà réduite par le navigateur (~150-400 Ko)
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

export type Legumes = "oui" | "peu" | "non";

export interface ScanResult {
  est_un_repas: boolean;
  plat: string;
  proteines_g: number;
  legumes: Legumes;
  conseil: string;
}

/** Schéma JSON imposé à la réponse (structured outputs). */
export const SCAN_SCHEMA = {
  type: "object",
  properties: {
    est_un_repas: { type: "boolean", description: "true si la photo montre un repas, un en-cas ou une boisson nourrissante" },
    plat: { type: "string", description: "Nom court du plat en français, 2 à 6 mots" },
    proteines_g: { type: "integer", description: "Estimation des protéines de toute l'assiette, en grammes" },
    legumes: { type: "string", enum: ["oui", "peu", "non"], description: "oui : environ la moitié de l'assiette ; peu : présents mais moins ; non : absents" },
    conseil: { type: "string", description: "Une seule phrase d'ajustement, en français, 140 caractères maximum" },
  },
  required: ["est_un_repas", "plat", "proteines_g", "legumes", "conseil"],
  additionalProperties: false,
} as const;

const DIET_LABELS: Record<string, string> = {
  tout: "mange de tout",
  peu_viande: "mange peu de viande",
  vegetarienne: "végétarienne (ni viande ni poisson)",
  sans_lactose: "sans lactose",
  sans_gluten: "sans gluten",
};

/** Consigne système : stable (mise en cache), sans donnée personnelle. */
export const SYSTEM_PROMPT = `Tu analyses la photo d'un repas pour HORMYX, un programme de bien-être pour les femmes de 40 à 60 ans en périménopause et ménopause. L'objectif : l'aider à manger assez de protéines pour garder son muscle, avec des légumes.

Ta tâche :
1. Dire si la photo montre bien un repas ou un en-cas (est_un_repas). Si ce n'est pas le cas, mets proteines_g à 0, legumes à "non", plat à "Photo non reconnue" et conseil à "Prenez votre assiette en photo, vue de dessus et bien éclairée."
2. Nommer le plat simplement, en français.
3. Estimer les protéines de toute l'assiette en grammes, à partir des portions visibles (valeurs moyennes des tables nutritionnelles françaises). C'est une estimation : arrondis à 5 g près au-delà de 10 g.
4. Évaluer les légumes : "oui" s'ils couvrent environ la moitié de l'assiette, "peu" s'ils sont présents mais moins, "non" s'ils sont absents.
5. Écrire UNE phrase d'ajustement concrète, au vouvoiement, chaleureuse, 140 caractères maximum. Si les protéines sont sous le repère du repas, propose UN aliment simple à ajouter avec la quantité de protéines qu'il apporte (ex. « Ajoutez un yaourt grec pour atteindre 25 g. »). Si le repère est atteint, félicite-la et, si besoin, suggère des légumes.

Règles strictes :
- Respecte son alimentation : jamais de viande ni de poisson pour une végétarienne, rien avec du lactose si elle est sans lactose, rien avec du gluten si elle est sans gluten.
- Jamais de calories, de régime, de restriction, de culpabilité ni de jugement sur le plat.
- Jamais de complément alimentaire, de médicament ni de conseil médical.
- N'invente pas d'aliment invisible sur la photo.`;

export function buildUserText(proteinesRepas: number, alimentation: string[]): string {
  const diet = alimentation.map((a) => DIET_LABELS[a]).filter(Boolean);
  return [
    `Repère de protéines pour ce repas : ${proteinesRepas} g.`,
    `Son alimentation : ${diet.length ? diet.join(", ") : "mange de tout"}.`,
    "Analyse la photo.",
  ].join("\n");
}

const clean = (s: unknown, max: number) =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** Contrôle et borne la réponse du modèle avant de la renvoyer. */
export function normalizeScan(raw: unknown): ScanResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const est = r.est_un_repas === true;
  const g = Number(r.proteines_g);
  const legumes = r.legumes === "oui" || r.legumes === "peu" || r.legumes === "non" ? r.legumes : null;
  const plat = clean(r.plat, 80);
  const conseil = clean(r.conseil, 200);
  if (!Number.isFinite(g) || !legumes || !plat || !conseil) return null;
  return {
    est_un_repas: est,
    plat,
    proteines_g: est ? Math.max(0, Math.min(200, Math.round(g))) : 0,
    legumes: est ? legumes : "non",
    conseil,
  };
}

/** Vérifie l'image envoyée (base64 sans préfixe data:). */
export function checkImage(data: unknown, mediaType: unknown): { data: string; mediaType: ImageType } | string {
  if (typeof data !== "string" || !data) return "Photo manquante";
  if (!IMAGE_TYPES.includes(mediaType as ImageType)) return "Format de photo non pris en charge";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return "Photo illisible";
  if ((data.length * 3) / 4 > MAX_IMAGE_BYTES) return "Photo trop lourde";
  return { data, mediaType: mediaType as ImageType };
}
