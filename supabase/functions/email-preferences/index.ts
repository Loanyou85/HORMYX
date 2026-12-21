/**
 * Désabonnement des emails d'accompagnement, sans connexion :
 * - depuis la page /desabonnement du site (POST JSON { u, t }) ;
 * - en un clic depuis la messagerie (POST « List-Unsubscribe=One-Click » sur ?u=…&t=…).
 * Le jeton t est une signature HMAC de l'identifiant (secret JOBS_SECRET).
 * Relance après bilan (personne sans compte) : ?lead=<jeton> ou { lead }.
 * Les rappels quotidiens, choisis par l'utilisatrice, se règlent dans son profil.
 */
import { admin } from "../_shared/clients.ts";
import { json, preflight } from "../_shared/http.ts";
import { checkUnsubscribeToken, cleanSecret } from "../_shared/retention.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "Méthode non autorisée" }, 405);

  const q0 = new URL(req.url).searchParams;
  const leadBody = q0.get("lead") ? {} : await req.clone().json().catch(() => ({}));
  const lead = q0.get("lead") ?? (typeof leadBody.lead === "string" ? leadBody.lead : "");
  if (lead) {
    if (!/^[0-9a-f-]{36}$/i.test(lead)) return json(req, { error: "Lien invalide" }, 400);
    const { data, error } = await admin.rpc("lead_unsubscribe", { p_token: lead });
    if (error) {
      console.error("email-preferences: lead", error);
      return json(req, { error: "Enregistrement impossible" }, 500);
    }
    return data ? json(req, { ok: true }) : json(req, { error: "Lien invalide" }, 400);
  }
  const secret = cleanSecret(Deno.env.get("JOBS_SECRET"));
  if (!secret) return json(req, { error: "Service indisponible" }, 503);

  const q = new URL(req.url).searchParams;
  let u = q.get("u") ?? "";
  let t = q.get("t") ?? "";
  if (!u || !t) {
    const body = await req.json().catch(() => ({}));
    u = typeof body.u === "string" ? body.u : "";
    t = typeof body.t === "string" ? body.t : "";
  }
  if (!/^[0-9a-f-]{36}$/i.test(u) || !(await checkUnsubscribeToken(secret, u, t))) {
    return json(req, { error: "Lien invalide" }, 400);
  }
  const { error } = await admin.from("profiles").update({ emails_accompagnement: false }).eq("id", u);
  if (error) {
    console.error("email-preferences", error);
    return json(req, { error: "Enregistrement impossible" }, 500);
  }
  return json(req, { ok: true });
});
