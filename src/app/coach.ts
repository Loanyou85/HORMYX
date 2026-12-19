/** Coach IA côté téléphone : conversation gardée sur l'appareil, appel serveur, mode aperçu. */
import { backendReady } from "../lib/access";
import { callFunction } from "../lib/supabase";
import { detectAlerte, REPONSES_FIXES, type Alerte } from "../../supabase/functions/_shared/coach";

export { MAX_USER_CHARS } from "../../supabase/functions/_shared/coach";
export type { Alerte };

export interface CoachMsg {
  role: "user" | "assistant";
  content: string;
  alerte?: Alerte | null;
}

const KEY = "hormyx.coach";
const KEEP = 40;

export function loadHistory(): CoachMsg[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw)
      ? raw.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-KEEP)
      : [];
  } catch {
    return [];
  }
}

export function saveHistory(msgs: CoachMsg[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(msgs.slice(-KEEP)));
  } catch {
    /* stockage plein ou désactivé : la conversation reste en mémoire */
  }
}

export const clearCoachHistory = () => localStorage.removeItem(KEY);

export interface CoachReply {
  reply: string;
  alerte: Alerte | null;
  restants: number | null;
}

/**
 * Situations graves : réponse fixe tout de suite, sans réseau.
 * (Le serveur fait la même vérification de son côté.)
 */
export function localUrgentReply(question: string): CoachReply | null {
  const alerte = detectAlerte(question);
  if (alerte === "urgence" || alerte === "detresse") return { reply: REPONSES_FIXES[alerte], alerte, restants: null };
  return null;
}

export async function askCoach(history: CoachMsg[], previewProteinesRepas = 25): Promise<CoachReply> {
  const question = history[history.length - 1]?.content ?? "";
  const urgent = localUrgentReply(question);
  if (urgent) return urgent;
  if (!backendReady) {
    await new Promise((r) => setTimeout(r, 900));
    return {
      reply:
        `Exemple de réponse (mode aperçu) : visez environ ${previewProteinesRepas} g de protéines à chaque repas, ` +
        "avec un dîner qui en contient aussi : il aide à moins craquer le soir.\n- Ajoutez des légumes à volonté\n- Gardez une collation vers 16 h",
      alerte: detectAlerte(question),
      restants: null,
    };
  }
  return callFunction<CoachReply>("coach", {
    messages: history.map(({ role, content }) => ({ role, content })),
  });
}

export const SUGGESTIONS = [
  "Que manger le soir pour éviter les fringales\u00a0?",
  "Comment mieux dormir avec les bouffées de chaleur\u00a0?",
  "Je suis fatiguée\u00a0: je fais quand même ma séance\u00a0?",
  "Une idée de petit-déjeuner riche en protéines\u00a0?",
];
