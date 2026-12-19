import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { diagnoseUnreachable } from "./unreachable";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Faux tant que Supabase n'est pas configuré : l'app tourne alors en mode aperçu. */
export const backendReady = Boolean(url && key);

export const supabase: SupabaseClient | null = backendReady
  ? createClient(url!, key!, {
      // « implicit » : le lien de connexion reçu par email fonctionne dans n'importe quel navigateur
      // (application Gmail, autre téléphone…). Avec « pkce », il ne marche que dans le navigateur
      // qui a demandé l'email, ce qui échoue souvent sur mobile.
      auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

/** Erreur d'appel à une fonction serveur, avec un code court qui dit quoi régler. */
export class FunctionError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

/** Appelle une Edge Function et renvoie sa réponse JSON (ou lève une FunctionError lisible). */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new FunctionError("Service indisponible", "site_non_configure");
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const fallback = "Une erreur est survenue. Réessayez dans un instant.";
    // Fonction injoignable : on cherche la vraie cause (non déployée, Verify JWT, CORS, réseau).
    if (error.name === "FunctionsFetchError") throw new FunctionError(fallback, await diagnoseUnreachable(url!, name));
    if (error.name === "FunctionsRelayError") throw new FunctionError(fallback, `relais_supabase_${name}`);
    const ctx = (error as { context?: Response }).context;
    const status = ctx?.status ?? 0;
    let j: { error?: string; code?: string | number; message?: string } | null = null;
    try {
      j = ctx ? await ctx.json() : null;
    } catch {
      /* corps non JSON */
    }
    const code =
      typeof j?.code === "string" && j.error
        ? j.code
        : status === 404
          ? `fonction_introuvable_${name}`
          : status === 401
            ? `acces_refuse_${name}`
            : j?.code === "BOOT_ERROR" || status === 503
              ? `demarrage_impossible_${name}`
              : `http_${status}_${name}`;
    throw new FunctionError(j?.error ?? fallback, code);
  }
  return data as T;
}
