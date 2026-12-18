import Stripe from "npm:stripe@23";
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";
import { env } from "./http.ts";

export const stripe = new Stripe(env("STRIPE_SECRET_KEY"), {
  httpClient: Stripe.createFetchHttpClient(),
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
