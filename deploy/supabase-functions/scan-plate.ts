// @ts-nocheck
// scan-plate : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/scan-plate. Ne pas modifier ici.
// supabase/functions/scan-plate/index.ts
import Anthropic from "npm:@anthropic-ai/sdk@0.137";

// supabase/functions/_shared/clients.ts
import Stripe from "npm:stripe@23";
import { createClient } from "npm:@supabase/supabase-js@2";

// supabase/functions/_shared/http.ts
var withWww = (o) => {
  try {
    const u = new URL(o);
    const host = u.host.startsWith("www.") ? u.host.slice(4) : `www.${u.host}`;
    return [
      u.origin,
      `${u.protocol}//${host}`
    ];
  } catch {
    return [];
  }
};
var allowed = [
  Deno.env.get("ALLOWED_ORIGINS") ?? "",
  Deno.env.get("SITE_URL") ?? ""
].join(",").split(",").map((s) => s.trim()).filter(Boolean).flatMap(withWww);
function corsHeaders(req) {
  const origin = req.headers.get("origin") ?? "";
  const allow = allowed.length === 0 || allowed.includes(origin) ? origin || "*" : allowed[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin"
  };
}
function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json"
    }
  });
}
function preflight(req) {
  return req.method === "OPTIONS" ? new Response("ok", {
    headers: corsHeaders(req)
  }) : null;
}
function env(name) {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

// supabase/functions/_shared/clients.ts
var stripeClient = null;
var stripe = new Proxy({}, {
  get(_target, prop) {
    stripeClient ??= new Stripe(env("STRIPE_SECRET_KEY"), {
      httpClient: Stripe.createFetchHttpClient()
    });
    return Reflect.get(stripeClient, prop);
  }
});
var serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? env("SUPABASE_SECRET_KEY");
var admin = createClient(env("SUPABASE_URL"), serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});
async function getUser(req) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

// supabase/functions/_shared/scan.ts
var SCANS_PER_DAY = 15;
var MAX_IMAGE_BYTES = 15e5;
var IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];
var SCAN_SCHEMA = {
  type: "object",
  properties: {
    est_un_repas: {
      type: "boolean",
      description: "true si la photo montre un repas, un en-cas ou une boisson nourrissante"
    },
    plat: {
      type: "string",
      description: "Nom court du plat en fran\xE7ais, 2 \xE0 6 mots"
    },
    proteines_g: {
      type: "integer",
      description: "Estimation des prot\xE9ines de toute l'assiette, en grammes"
    },
    legumes: {
      type: "string",
      enum: [
        "oui",
        "peu",
        "non"
      ],
      description: "oui : environ la moiti\xE9 de l'assiette ; peu : pr\xE9sents mais moins ; non : absents"
    },
    conseil: {
      type: "string",
      description: "Une seule phrase d'ajustement, en fran\xE7ais, 140 caract\xE8res maximum"
    }
  },
  required: [
    "est_un_repas",
    "plat",
    "proteines_g",
    "legumes",
    "conseil"
  ],
  additionalProperties: false
};
var DIET_LABELS = {
  tout: "mange de tout",
  peu_viande: "mange peu de viande",
  vegetarienne: "v\xE9g\xE9tarienne (ni viande ni poisson)",
  sans_lactose: "sans lactose",
  sans_gluten: "sans gluten"
};
var SYSTEM_PROMPT = `Tu analyses la photo d'un repas pour HORMYX, un programme de bien-\xEAtre pour les femmes de 40 \xE0 60 ans en p\xE9rim\xE9nopause et m\xE9nopause. L'objectif : l'aider \xE0 manger assez de prot\xE9ines pour garder son muscle, avec des l\xE9gumes.

Ta t\xE2che :
1. Dire si la photo montre bien un repas ou un en-cas (est_un_repas). Si ce n'est pas le cas, mets proteines_g \xE0 0, legumes \xE0 "non", plat \xE0 "Photo non reconnue" et conseil \xE0 "Prenez votre assiette en photo, vue de dessus et bien \xE9clair\xE9e."
2. Nommer le plat simplement, en fran\xE7ais.
3. Estimer les prot\xE9ines de toute l'assiette en grammes, \xE0 partir des portions visibles (valeurs moyennes des tables nutritionnelles fran\xE7aises). C'est une estimation : arrondis \xE0 5 g pr\xE8s au-del\xE0 de 10 g.
4. \xC9valuer les l\xE9gumes : "oui" s'ils couvrent environ la moiti\xE9 de l'assiette, "peu" s'ils sont pr\xE9sents mais moins, "non" s'ils sont absents.
5. \xC9crire UNE phrase d'ajustement concr\xE8te, au vouvoiement, chaleureuse, 140 caract\xE8res maximum. Si les prot\xE9ines sont sous le rep\xE8re du repas, propose UN aliment simple \xE0 ajouter avec la quantit\xE9 de prot\xE9ines qu'il apporte (ex. \xAB Ajoutez un yaourt grec pour atteindre 25 g. \xBB). Si le rep\xE8re est atteint, f\xE9licite-la et, si besoin, sugg\xE8re des l\xE9gumes.

R\xE8gles strictes :
- Respecte son alimentation : jamais de viande ni de poisson pour une v\xE9g\xE9tarienne, rien avec du lactose si elle est sans lactose, rien avec du gluten si elle est sans gluten.
- Jamais de calories, de r\xE9gime, de restriction, de culpabilit\xE9 ni de jugement sur le plat.
- Jamais de compl\xE9ment alimentaire, de m\xE9dicament ni de conseil m\xE9dical.
- N'invente pas d'aliment invisible sur la photo.`;
function buildUserText(proteinesRepas, alimentation) {
  const diet = alimentation.map((a) => DIET_LABELS[a]).filter(Boolean);
  return [
    `Rep\xE8re de prot\xE9ines pour ce repas : ${proteinesRepas} g.`,
    `Son alimentation : ${diet.length ? diet.join(", ") : "mange de tout"}.`,
    "Analyse la photo."
  ].join("\n");
}
var clean = (s, max) => typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "";
function normalizeScan(raw) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw;
  const est = r.est_un_repas === true;
  const g = Number(r.proteines_g);
  const legumes = r.legumes === "oui" || r.legumes === "peu" || r.legumes === "non" ? r.legumes : null;
  const plat = clean(r.plat, 80);
  const conseil = clean(r.conseil, 200);
  if (!Number.isFinite(g) || !legumes || !plat || !conseil) return null;
  return {
    est_un_repas: est,
    plat,
    proteines_g: est ? Math.max(0, Math.min(200, Math.round(g))) : 0,
    legumes: est ? legumes : "non",
    conseil
  };
}
function checkImage(data, mediaType) {
  if (typeof data !== "string" || !data) return "Photo manquante";
  if (!IMAGE_TYPES.includes(mediaType)) return "Format de photo non pris en charge";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return "Photo illisible";
  if (data.length * 3 / 4 > MAX_IMAGE_BYTES) return "Photo trop lourde";
  return {
    data,
    mediaType
  };
}

// supabase/functions/_shared/stripe-sync.ts
var ACTIVE_STATUSES = [
  "active",
  "trialing"
];
function grantsAccess(row) {
  return ACTIVE_STATUSES.includes(row.status) && !row.paused;
}

// supabase/functions/scan-plate/index.ts
var MODEL = "claude-opus-5-5";
var client = null;
var anthropic = () => client ??= new Anthropic({
  apiKey: Deno.env.get("ANTHROPIC_API_KEY"),
  timeout: 45e3,
  maxRetries: 1
});
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, {
    error: "Non connect\xE9e"
  }, 401);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json(req, {
    error: "Le scan n'est pas encore activ\xE9. Notez votre repas \xE0 la main."
  }, 503);
  try {
    const body = await req.json().catch(() => ({}));
    const image = checkImage(body.image, body.mediaType);
    if (typeof image === "string") return json(req, {
      error: image
    }, 400);
    const { data: subs } = await admin.from("subscriptions").select("status, paused").eq("user_id", user.id);
    if (!subs?.some(grantsAccess)) return json(req, {
      error: "Abonnement inactif"
    }, 403);
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const { data: allowed2, error: quotaError } = await admin.rpc("consume_scan", {
      p_user: user.id,
      p_day: today,
      p_limit: SCANS_PER_DAY
    });
    if (quotaError) throw quotaError;
    if (!allowed2) return json(req, {
      error: `Vous avez fait ${SCANS_PER_DAY} scans aujourd'hui. Notez la suite \xE0 la main, \xE0 demain !`
    }, 429);
    const [{ data: plan }, { data: answers }] = await Promise.all([
      admin.from("plans").select("proteines_repas").eq("user_id", user.id).maybeSingle(),
      admin.from("onboarding_answers").select("answers").eq("user_id", user.id).maybeSingle()
    ]);
    const perMeal = plan?.proteines_repas ?? 25;
    const alimentation = Array.isArray(answers?.answers?.alimentation) ? answers.answers.alimentation : [];
    const response = await anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 4e3,
      betas: [
        "server-side-fallback-2026-07-01"
      ],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: SCAN_SCHEMA
        }
      },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: image.mediaType,
                data: image.data
              }
            },
            {
              type: "text",
              text: buildUserText(perMeal, alimentation)
            }
          ]
        }
      ]
    });
    if (response.stop_reason === "refusal") return json(req, {
      error: "Cette photo n'a pas pu \xEAtre analys\xE9e. Notez votre repas \xE0 la main."
    }, 422);
    const text = response.content.find((b) => b.type === "text");
    let parsed = null;
    try {
      parsed = text && text.type === "text" ? JSON.parse(text.text) : null;
    } catch {
      parsed = null;
    }
    const result = normalizeScan(parsed);
    if (!result) return json(req, {
      error: "Analyse incompl\xE8te. R\xE9essayez ou notez votre repas \xE0 la main."
    }, 502);
    return json(req, {
      result,
      repereRepas: perMeal
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      return json(req, {
        error: "Le scan est tr\xE8s demand\xE9. R\xE9essayez dans une minute."
      }, 503);
    }
    if (e instanceof Anthropic.AuthenticationError) {
      console.error("scan-plate: cl\xE9 ANTHROPIC_API_KEY refus\xE9e");
      return json(req, {
        error: "Le scan est momentan\xE9ment indisponible. Notez votre repas \xE0 la main."
      }, 503);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("scan-plate: API", e.status, e.message);
      return json(req, {
        error: "Le scan est momentan\xE9ment indisponible. Notez votre repas \xE0 la main."
      }, 503);
    }
    console.error("scan-plate", e);
    return json(req, {
      error: "Le scan est momentan\xE9ment indisponible. Notez votre repas \xE0 la main."
    }, 500);
  }
});
