/**
 * Scan d'assiette : photo → plat, protéines estimées, légumes, une phrase d'ajustement.
 * La photo est transmise à l'API Claude (Anthropic) puis oubliée : rien n'est stocké.
 * Corps : { image: base64 sans préfixe, mediaType: "image/jpeg" | "image/png" | "image/webp" }.
 */
import Anthropic from "npm:@anthropic-ai/sdk@0.137";
import { admin, getUser } from "../_shared/clients.ts";
import { json, preflight } from "../_shared/http.ts";
import { buildUserText, checkImage, normalizeScan, SCAN_SCHEMA, SCANS_PER_DAY, SYSTEM_PROMPT } from "../_shared/scan.ts";
import { grantsAccess } from "../_shared/stripe-sync.ts";

const MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY"), timeout: 45_000, maxRetries: 1 }));

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json(req, { error: "Le scan n'est pas encore activé. Notez votre repas à la main." }, 503);

  try {
    const body = await req.json().catch(() => ({}));
    const image = checkImage(body.image, body.mediaType);
    if (typeof image === "string") return json(req, { error: image }, 400);

    const { data: subs } = await admin.from("subscriptions").select("status, paused").eq("user_id", user.id);
    if (!subs?.some(grantsAccess)) return json(req, { error: "Abonnement inactif" }, 403);

    const today = new Date().toISOString().slice(0, 10);
    const { data: allowed, error: quotaError } = await admin.rpc("consume_scan", { p_user: user.id, p_day: today, p_limit: SCANS_PER_DAY });
    if (quotaError) throw quotaError;
    if (!allowed) return json(req, { error: `Vous avez fait ${SCANS_PER_DAY} scans aujourd'hui. Notez la suite à la main, à demain !` }, 429);

    const [{ data: plan }, { data: answers }] = await Promise.all([
      admin.from("plans").select("proteines_repas").eq("user_id", user.id).maybeSingle(),
      admin.from("onboarding_answers").select("answers").eq("user_id", user.id).maybeSingle(),
    ]);
    const perMeal = plan?.proteines_repas ?? 25;
    const alimentation: string[] = Array.isArray(answers?.answers?.alimentation) ? answers.answers.alimentation : [];

    const response = await anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCAN_SCHEMA } },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
            { type: "text", text: buildUserText(perMeal, alimentation) },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") return json(req, { error: "Cette photo n'a pas pu être analysée. Notez votre repas à la main." }, 422);
    const text = response.content.find((b) => b.type === "text");
    let parsed: unknown = null;
    try {
      parsed = text && text.type === "text" ? JSON.parse(text.text) : null;
    } catch {
      parsed = null;
    }
    const result = normalizeScan(parsed);
    if (!result) return json(req, { error: "Analyse incomplète. Réessayez ou notez votre repas à la main." }, 502);
    return json(req, { result, repereRepas: perMeal });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      return json(req, { error: "Le scan est très demandé. Réessayez dans une minute." }, 503);
    }
    if (e instanceof Anthropic.AuthenticationError) {
      console.error("scan-plate: clé ANTHROPIC_API_KEY refusée");
      return json(req, { error: "Le scan est momentanément indisponible. Notez votre repas à la main." }, 503);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("scan-plate: API", e.status, e.message);
      return json(req, { error: "Le scan est momentanément indisponible. Notez votre repas à la main." }, 503);
    }
    console.error("scan-plate", e);
    return json(req, { error: "Le scan est momentanément indisponible. Notez votre repas à la main." }, 500);
  }
});
