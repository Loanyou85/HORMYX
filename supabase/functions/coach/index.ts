/**
 * Coach IA : réponses courtes, basées sur le profil et le suivi de l'utilisatrice.
 * La conversation vit sur le téléphone ; le serveur ne la stocke pas.
 * Corps : { messages: [{ role: "user" | "assistant", content: string }, ...] } (finit par une question).
 * Réponse : { reply, alerte: "urgence" | "detresse" | "medecin" | null, restants }.
 */
import Anthropic from "npm:@anthropic-ai/sdk@0.137";
import { admin, getUser } from "../_shared/clients.ts";
import {
  addDays,
  buildContext,
  COACH_MESSAGES_PER_DAY,
  detectAlerte,
  mondayOf,
  normalizeReply,
  parisDay,
  REPONSES_FIXES,
  sanitizeHistory,
  SYSTEM_PROMPT,
} from "../_shared/coach.ts";
import { json, preflight } from "../_shared/http.ts";
import { grantsAccess } from "../_shared/stripe-sync.ts";

const MODEL = "claude-opus-5-5";
const INDISPONIBLE = "Le coach est momentanément indisponible. Réessayez dans quelques minutes.";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY"), timeout: 45_000, maxRetries: 1 }));

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, { error: "Non connectée" }, 401);

  try {
    const body = await req.json().catch(() => ({}));
    const messages = sanitizeHistory(body.messages);
    if (typeof messages === "string") return json(req, { error: messages }, 400);

    const { data: subs } = await admin.from("subscriptions").select("status, paused").eq("user_id", user.id);
    if (!subs?.some(grantsAccess)) return json(req, { error: "Abonnement inactif" }, 403);

    // Situations graves : réponse fixe immédiate, sans IA et sans décompter de message.
    const question = messages[messages.length - 1].content;
    const alerte = detectAlerte(question);
    if (alerte === "urgence" || alerte === "detresse") {
      return json(req, { reply: REPONSES_FIXES[alerte], alerte, restants: null });
    }

    if (!Deno.env.get("ANTHROPIC_API_KEY")) return json(req, { error: "Le coach n'est pas encore activé." }, 503);

    const today = parisDay();
    const { data: restants, error: quotaError } = await admin.rpc("consume_coach", {
      p_user: user.id,
      p_day: today,
      p_limit: COACH_MESSAGES_PER_DAY,
    });
    if (quotaError) throw quotaError;
    if (restants === -1) {
      return json(req, { error: `Vous avez posé ${COACH_MESSAGES_PER_DAY} questions aujourd'hui. Le coach vous retrouve demain !` }, 429);
    }

    const [profile, plan, answers, checkins, meals, workouts] = await Promise.all([
      admin.from("profiles").select("prenom, age").eq("id", user.id).maybeSingle(),
      admin
        .from("plans")
        .select("profil, proteines_jour, proteines_repas, niveau, seances_semaine, duree_seance")
        .eq("user_id", user.id)
        .maybeSingle(),
      admin.from("onboarding_answers").select("answers").eq("user_id", user.id).maybeSingle(),
      admin
        .from("checkins")
        .select("energie, sommeil, bouffees, humeur, fringales, declencheurs")
        .eq("user_id", user.id)
        .gte("day", addDays(today, -6))
        .lte("day", today),
      admin.from("meals").select("proteines_g").eq("user_id", user.id).eq("eaten_on", today),
      admin.from("workouts").select("id").eq("user_id", user.id).gte("done_on", mondayOf(today)).lte("done_on", today),
    ]);
    const a = (answers.data?.answers ?? {}) as Record<string, unknown>;
    const context = buildContext({
      prenom: profile.data?.prenom || a.prenom,
      age: profile.data?.age ?? a.age,
      plan: plan.data,
      answers: a,
      checkins: checkins.data ?? [],
      proteinesAujourdhui: (meals.data ?? []).reduce((s, m) => s + (m.proteines_g ?? 0), 0),
      seancesSemaine: workouts.data?.length ?? 0,
      date: today,
    });

    const response = await anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 3000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: SYSTEM_PROMPT },
        { type: "text", text: context },
      ],
      messages,
    });

    if (response.stop_reason === "refusal") {
      return json(req, {
        reply: "Je ne peux pas répondre à cette question. Pour tout ce qui touche à votre santé, votre médecin reste la bonne personne.",
        alerte: alerte ?? "medecin",
        restants,
      });
    }
    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("\n");
    const reply = normalizeReply(text);
    if (!reply) return json(req, { error: INDISPONIBLE }, 502);
    return json(req, { reply, alerte, restants });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json(req, { error: "Le coach est très demandé. Réessayez dans une minute." }, 503);
    if (e instanceof Anthropic.AuthenticationError) {
      console.error("coach: clé ANTHROPIC_API_KEY refusée");
      return json(req, { error: INDISPONIBLE }, 503);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("coach: API", e.status, e.message);
      return json(req, { error: INDISPONIBLE }, 503);
    }
    console.error("coach", e);
    return json(req, { error: INDISPONIBLE }, 500);
  }
});
