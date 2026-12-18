import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Faux tant que Supabase n'est pas configuré : l'app tourne alors en mode aperçu. */
export const backendReady = Boolean(url && key);

export const supabase: SupabaseClient | null = backendReady
  ? createClient(url!, key!, {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

/** Appelle une Edge Function et renvoie sa réponse JSON (ou lève l'erreur lisible). */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("Service indisponible");
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = "Une erreur est survenue. Réessayez dans un instant.";
    const ctx = (error as { context?: Response }).context;
    try {
      const j = ctx ? await ctx.json() : null;
      if (j?.error) message = j.error;
    } catch {
      /* corps non JSON */
    }
    throw new Error(message);
  }
  return data as T;
}
