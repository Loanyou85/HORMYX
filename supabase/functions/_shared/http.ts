/** Réponses JSON + CORS limités au site. */
// Origines autorisées : ALLOWED_ORIGINS + SITE_URL, avec et sans « www », sans « / » final.
const withWww = (o: string) => {
  try {
    const u = new URL(o);
    const host = u.host.startsWith("www.") ? u.host.slice(4) : `www.${u.host}`;
    return [u.origin, `${u.protocol}//${host}`];
  } catch {
    return [];
  }
};
const allowed = [Deno.env.get("ALLOWED_ORIGINS") ?? "", Deno.env.get("SITE_URL") ?? ""]
  .join(",")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .flatMap(withWww);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  // Rien de configuré : on répond quand même, pour que le message d'erreur précis s'affiche.
  const allow = allowed.length === 0 || allowed.includes(origin) ? origin || "*" : allowed[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

export function preflight(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders(req) }) : null;
}

export function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

/**
 * Code court qui dit QUOI régler (affiché sous le message d'erreur, et dans les Logs).
 * Ne contient aucun secret.
 */
export function diagnose(e: unknown): string {
  const err = e as { message?: string; type?: string; code?: string; param?: string };
  const missing = err?.message?.match(/Variable d'environnement manquante : (\w+)/);
  if (missing) return `secret_manquant_${missing[1]}`;
  if (err?.type === "StripeAuthenticationError") return "stripe_cle_invalide";
  if (err?.type === "StripePermissionError") return "stripe_cle_sans_droit";
  if (err?.code === "resource_missing" && err.param?.includes("price")) return "stripe_prix_introuvable";
  if (err?.type?.startsWith("Stripe")) return `stripe_${err.code ?? err.type}`;
  return "erreur_serveur";
}
