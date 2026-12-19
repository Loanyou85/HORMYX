import Stripe from "npm:stripe@23";
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";
import { env } from "./http.ts";

let stripeClient: Stripe | null = null;
/**
 * Client Stripe créé à la première utilisation : si STRIPE_SECRET_KEY manque,
 * l'erreur est attrapée par la fonction (code « secret_manquant_STRIPE_SECRET_KEY »)
 * au lieu de faire planter la fonction au démarrage sans explication.
 */
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    stripeClient ??= new Stripe(env("STRIPE_SECRET_KEY"), { httpClient: Stripe.createFetchHttpClient() });
    return Reflect.get(stripeClient, prop);
  },
});

/** Client service_role : contourne la RLS. Uniquement côté serveur. */
// Clé injectée automatiquement par Supabase (ancien ou nouveau nom selon le projet).
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? env("SUPABASE_SECRET_KEY");
export const admin: SupabaseClient = createClient(env("SUPABASE_URL"), serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Utilisatrice authentifiée à partir de l'en-tête Authorization (ou null). */
export async function getUser(req: Request): Promise<User | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}
