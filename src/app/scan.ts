/** Scan d'assiette côté téléphone : réduction de la photo puis analyse serveur. */
import { backendReady } from "../lib/access";
import { callFunction } from "../lib/supabase";

export interface ScanResult {
  est_un_repas: boolean;
  plat: string;
  proteines_g: number;
  legumes: "oui" | "peu" | "non";
  conseil: string;
}

const MAX_SIDE = 1024;

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* format non géré par createImageBitmap : on tente <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Photo → JPEG de 1024 px max (≈ 150-300 Ko), en base64 sans préfixe. */
export async function preparePhoto(file: Blob): Promise<{ image: string; mediaType: "image/jpeg" }> {
  const src = await decode(file);
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  if (!w || !h) throw new Error("Photo illisible");
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Photo illisible");
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  if ("close" in src) src.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
  return { image: dataUrl.slice(dataUrl.indexOf(",") + 1), mediaType: "image/jpeg" };
}

/** Résultat simulé du mode aperçu (aucun appel réseau). */
const PREVIEW: ScanResult = {
  est_un_repas: true,
  plat: "Lentilles, riz et haricots verts",
  proteines_g: 20,
  legumes: "peu",
  conseil: "Ajoutez un œuf dur pour atteindre 26 g, et doublez les haricots verts.",
};

export async function scanPlate(file: Blob): Promise<ScanResult> {
  const photo = await preparePhoto(file);
  if (!backendReady) {
    await new Promise((r) => setTimeout(r, 1200));
    return PREVIEW;
  }
  const { result } = await callFunction<{ result: ScanResult }>("scan-plate", photo);
  return result;
}
