/**
 * Quand le navigateur n'atteint pas une Edge Function (« Failed to fetch »), on ne sait pas pourquoi.
 * Une simple requête GET, sans en-tête, passe le contrôle CORS de la passerelle Supabase
 * et révèle la vraie cause : fonction non déployée, Verify JWT activé, plantage au démarrage,
 * ou adresse du site non autorisée par la fonction.
 */
export async function diagnoseUnreachable(
  baseUrl: string,
  name: string,
  doFetch: typeof fetch = fetch,
  online: boolean = typeof navigator === "undefined" ? true : navigator.onLine,
): Promise<string> {
  if (!online) return "hors_ligne";
  let res: Response;
  try {
    res = await doFetch(`${baseUrl.replace(/\/+$/, "")}/functions/v1/${name}`, { method: "GET" });
  } catch {
    // La passerelle répond avec CORS ouvert : si même le GET est bloqué, c'est la fonction
    // qui refuse l'adresse du site (SITE_URL / ALLOWED_ORIGINS), ou l'URL Supabase est fausse.
    return `origine_non_autorisee_${name}`;
  }
  const sbCode = res.headers.get("sb-error-code") ?? "";
  let bodyCode = "";
  try {
    const j = (await res.json()) as { code?: unknown };
    bodyCode = typeof j?.code === "string" ? j.code : "";
  } catch {
    /* corps non JSON */
  }
  const code = sbCode || bodyCode;
  if (res.status === 404 || code === "NOT_FOUND") return `fonction_non_deployee_${name}`;
  if (res.status === 401 || code.startsWith("UNAUTHORIZED")) return `acces_refuse_${name}`;
  if (code === "BOOT_ERROR" || res.status === 503) return `demarrage_impossible_${name}`;
  return `fonction_injoignable_${name}`;
}
