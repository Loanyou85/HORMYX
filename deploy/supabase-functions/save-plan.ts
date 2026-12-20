// @ts-nocheck
// save-plan : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/save-plan. Ne pas modifier ici.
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
function diagnose(e) {
  const err = e;
  const missing = err?.message?.match(/Variable d'environnement manquante : (\w+)/);
  if (missing) return `secret_manquant_${missing[1]}`;
  if (err?.type === "StripeAuthenticationError") return "stripe_cle_invalide";
  if (err?.type === "StripePermissionError") return "stripe_cle_sans_droit";
  if (err?.code === "resource_missing" && err.param?.includes("price")) return "stripe_prix_introuvable";
  if (err?.type?.startsWith("Stripe")) return `stripe_${err.code ?? err.type}`;
  return "erreur_serveur";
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

// supabase/functions/_shared/plan.ts
var emptyAnswers = {
  prenom: "",
  age: 50,
  consentementSante: false,
  regles: null,
  gene: [],
  duree: null,
  essaye: [],
  tailleCm: null,
  poidsKg: null,
  tourTailleCm: null,
  objectif: null,
  activite: null,
  renfo: null,
  petitDej: null,
  grignotage: null,
  sommeil: null,
  alimentation: [],
  temps: null,
  frein: [],
  rappels: {
    actives: false,
    heure: "18:30"
  }
};
var PROFILS = {
  sommeil: {
    nom: "Sommeil d'abord",
    description: "Votre \xE9nergie passe par vos nuits. On commence par des s\xE9ances courtes et des soir\xE9es qui pr\xE9parent le sommeil."
  },
  soirees: {
    nom: "Soir\xE9es \xE0 reprendre en main",
    description: "Le soir est votre moment fragile. Des repas plus rassasiants dans la journ\xE9e et une collation \xE0 16 h vont changer la donne."
  },
  muscle: {
    nom: "Muscle \xE0 r\xE9veiller",
    description: "Votre priorit\xE9 : remettre vos muscles au travail, en douceur et sans mat\xE9riel. C'est le meilleur alli\xE9 de votre ventre."
  },
  reequilibrage: {
    nom: "R\xE9\xE9quilibrage",
    description: "Vous avez d\xE9j\xE0 de bonnes bases. On ajuste vos assiettes et on structure vos s\xE9ances pour prot\xE9ger votre muscle."
  }
};
var round5 = (n) => Math.round(n / 5) * 5;
function computeImc(tailleCm, poidsKg) {
  const m = tailleCm / 100;
  return poidsKg / (m * m);
}
function referenceWeight(tailleCm, poidsKg) {
  const imc = computeImc(tailleCm, poidsKg);
  if (imc > 30) {
    const m = tailleCm / 100;
    return 27 * m * m;
  }
  return poidsKg;
}
function proteinFactor(a) {
  return a.objectif === "forte" || a.renfo === "regulier" || a.renfo === "parfois" ? 1.3 : 1.2;
}
function proteinTargets(tailleCm, poidsKg, facteur) {
  const ref = referenceWeight(tailleCm, poidsKg);
  const jour = round5(ref * facteur);
  return {
    poidsReference: ref,
    jour,
    repas: perMeal(jour)
  };
}
function perMeal(jour) {
  return Math.max(25, Math.round(jour / 3));
}
function computeLevel(a) {
  const pratique = a.renfo === "parfois" || a.renfo === "regulier";
  const active = a.activite === "reguliere" || a.activite === "sportive";
  if (a.renfo === "regulier") return "intermediaire";
  return pratique && active ? "intermediaire" : "debutante";
}
function computeProfile(a) {
  if (a.sommeil === "mauvais" && a.gene.includes("fatigue")) return "sommeil";
  if (a.grignotage === "souvent" || a.grignotage === "tous_les_soirs") return "soirees";
  if (a.renfo === "jamais") return "muscle";
  return "reequilibrage";
}
function computePriorities(a, proteinesRepas, profil) {
  const vege = a.alimentation.includes("vegetarienne");
  const candidates = [];
  candidates.push({
    id: "proteines",
    titre: `${proteinesRepas} g de prot\xE9ines \xE0 chaque repas`,
    detail: vege ? "\u0152ufs, laitages, tofu, lentilles : on vous montre comment y arriver sans viande." : "Le geste n\xB01 pour garder votre muscle. Le scan d'assiette vous dit o\xF9 vous en \xEAtes."
  });
  if (profil === "sommeil" || a.gene.includes("sommeil")) {
    candidates.push({
      id: "sommeil",
      titre: "Des soir\xE9es qui pr\xE9parent la nuit",
      detail: "Pas de caf\xE9 apr\xE8s 14 h, d\xEEner plus t\xF4t, et des s\xE9ances all\xE9g\xE9es les jours de fatigue."
    });
  }
  if (profil === "soirees" || a.gene.includes("fringales")) {
    candidates.push({
      id: "collation",
      titre: "Une vraie collation \xE0 16 h",
      detail: "Prot\xE9in\xE9e et rassasiante, pour arriver au d\xEEner sans fringale."
    });
  }
  if (a.gene.includes("bouffees")) {
    candidates.push({
      id: "declencheurs",
      titre: "Rep\xE9rer vos d\xE9clencheurs",
      detail: "10 secondes par jour dans le journal pour voir ce qui pr\xE9c\xE8de vos bouff\xE9es de chaleur."
    });
  }
  candidates.push({
    id: "renfo",
    titre: "Renforcement, m\xEAme court",
    detail: "Vos s\xE9ances sont pens\xE9es pour r\xE9veiller les grands muscles : cuisses, fessiers, dos."
  });
  if (a.objectif === "ventre" || a.gene.includes("ventre")) {
    candidates.push({
      id: "tour_taille",
      titre: "Suivre votre tour de taille",
      detail: "Plus parlant que la balance : on le mesure une fois par semaine."
    });
  }
  if (a.petitDej === "rien" || a.petitDej === "cafe" || a.petitDej === "sucre") {
    candidates.push({
      id: "petit_dej",
      titre: "Un petit-d\xE9jeuner qui tient",
      detail: "Ajouter des prot\xE9ines le matin limite les fringales de la journ\xE9e."
    });
  }
  const order = {
    sommeil: [
      "sommeil",
      "proteines",
      "renfo",
      "declencheurs",
      "collation",
      "tour_taille",
      "petit_dej"
    ],
    soirees: [
      "collation",
      "proteines",
      "renfo",
      "petit_dej",
      "sommeil",
      "declencheurs",
      "tour_taille"
    ],
    muscle: [
      "renfo",
      "proteines",
      "tour_taille",
      "declencheurs",
      "collation",
      "sommeil",
      "petit_dej"
    ],
    reequilibrage: [
      "proteines",
      "renfo",
      "tour_taille",
      "declencheurs",
      "petit_dej",
      "collation",
      "sommeil"
    ]
  };
  return order[profil].map((id) => candidates.find((c) => c.id === id)).filter((c) => Boolean(c)).slice(0, 3);
}
function computePlan(a, adj = {}) {
  if (!a.tailleCm || !a.poidsKg) throw new Error("Taille et poids requis");
  const facteur = proteinFactor(a);
  const targets = proteinTargets(a.tailleCm, a.poidsKg, facteur);
  const profilId = computeProfile(a);
  const niveau = computeLevel(a);
  const proteinesJour = adj.proteinesJour ?? targets.jour;
  const proteinesRepas = perMeal(proteinesJour);
  const fatiguee = profilId === "sommeil";
  return {
    profil: {
      id: profilId,
      ...PROFILS[profilId]
    },
    imc: Math.round(computeImc(a.tailleCm, a.poidsKg) * 10) / 10,
    poidsReference: Math.round(targets.poidsReference),
    facteurProteines: facteur,
    proteinesJour,
    proteinesRepas,
    niveau,
    seancesSemaine: adj.seancesSemaine ?? (niveau === "intermediaire" && !fatiguee ? 4 : 3),
    dureeSeance: adj.dureeSeance ?? a.temps ?? 15,
    priorites: computePriorities(a, proteinesRepas, profilId)
  };
}

// supabase/functions/_shared/validate.ts
var ENUMS = {
  regles: [
    "regulieres",
    "irregulieres",
    "arretees_moins_1an",
    "arretees_plus_1an",
    "ne_sait_pas"
  ],
  gene: [
    "ventre",
    "kilos",
    "fatigue",
    "sommeil",
    "bouffees",
    "fringales",
    "articulations",
    "humeur"
  ],
  duree: [
    "moins_6m",
    "6_12m",
    "1_2ans",
    "plus"
  ],
  essaye: [
    "regime",
    "sport",
    "complements",
    "rien"
  ],
  objectif: [
    "ventre",
    "poids",
    "energie",
    "forte"
  ],
  activite: [
    "sedentaire",
    "marche",
    "reguliere",
    "sportive"
  ],
  renfo: [
    "jamais",
    "essaye",
    "parfois",
    "regulier"
  ],
  petitDej: [
    "rien",
    "cafe",
    "sucre",
    "sale"
  ],
  grignotage: [
    "jamais",
    "parfois",
    "souvent",
    "tous_les_soirs"
  ],
  sommeil: [
    "bon",
    "moyen",
    "mauvais"
  ],
  alimentation: [
    "tout",
    "peu_viande",
    "vegetarienne",
    "sans_lactose",
    "sans_gluten"
  ],
  frein: [
    "temps",
    "infos",
    "motivation",
    "quoi_manger"
  ]
};
var ValidationError = class extends Error {
};
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function oneOf(v, allowed2, field) {
  if (typeof v !== "string" || !allowed2.includes(v)) throw new ValidationError(`Champ invalide : ${field}`);
  return v;
}
function manyOf(v, allowed2, field, max = allowed2.length) {
  if (!Array.isArray(v) || v.length > max) throw new ValidationError(`Champ invalide : ${field}`);
  return [
    ...new Set(v.map((x) => oneOf(x, allowed2, field)))
  ];
}
var optional = (v, read) => v === null || v === void 0 ? null : read();
var optionalList = (v, read) => v === null || v === void 0 ? [] : read();
function num(v, min, max, field) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new ValidationError(`Champ invalide : ${field}`);
  return Math.round(v * 10) / 10;
}
function validateAnswers(input) {
  if (!isObj(input)) throw new ValidationError("R\xE9ponses manquantes");
  const a = input;
  const prenom = typeof a.prenom === "string" ? a.prenom.trim().slice(0, 30) : "";
  if (!prenom) throw new ValidationError("Champ invalide : prenom");
  if (a.consentementSante !== true) throw new ValidationError("Consentement donn\xE9es de sant\xE9 requis");
  const rappels = isObj(a.rappels) ? a.rappels : {};
  const heure = typeof rappels.heure === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(rappels.heure) ? rappels.heure : emptyAnswers.rappels.heure;
  const temps = num(a.temps, 10, 20, "temps");
  if (![
    10,
    15,
    20
  ].includes(temps)) throw new ValidationError("Champ invalide : temps");
  return {
    prenom,
    age: Math.round(num(a.age, 18, 100, "age")),
    consentementSante: true,
    regles: oneOf(a.regles, ENUMS.regles, "regles"),
    gene: manyOf(a.gene, ENUMS.gene, "gene", 3),
    duree: optional(a.duree, () => oneOf(a.duree, ENUMS.duree, "duree")),
    essaye: optionalList(a.essaye, () => manyOf(a.essaye, ENUMS.essaye, "essaye")),
    tailleCm: num(a.tailleCm, 130, 210, "tailleCm"),
    poidsKg: num(a.poidsKg, 35, 220, "poidsKg"),
    tourTailleCm: a.tourTailleCm === null || a.tourTailleCm === void 0 ? null : num(a.tourTailleCm, 50, 180, "tourTailleCm"),
    objectif: oneOf(a.objectif, ENUMS.objectif, "objectif"),
    activite: oneOf(a.activite, ENUMS.activite, "activite"),
    renfo: oneOf(a.renfo, ENUMS.renfo, "renfo"),
    petitDej: optional(a.petitDej, () => oneOf(a.petitDej, ENUMS.petitDej, "petitDej")),
    grignotage: oneOf(a.grignotage, ENUMS.grignotage, "grignotage"),
    sommeil: oneOf(a.sommeil, ENUMS.sommeil, "sommeil"),
    alimentation: manyOf(a.alimentation, ENUMS.alimentation, "alimentation"),
    temps,
    frein: optionalList(a.frein, () => manyOf(a.frein, ENUMS.frein, "frein")),
    rappels: {
      actives: rappels.actives === true,
      heure
    }
  };
}
function validateAdjustments(input) {
  if (input === void 0 || input === null) return {};
  if (!isObj(input)) throw new ValidationError("Ajustements invalides");
  const out = {};
  if (input.proteinesJour !== void 0) out.proteinesJour = Math.round(num(input.proteinesJour, 40, 200, "proteinesJour") / 5) * 5;
  if (input.seancesSemaine !== void 0) out.seancesSemaine = Math.round(num(input.seancesSemaine, 1, 7, "seancesSemaine"));
  if (input.dureeSeance !== void 0) {
    const d = num(input.dureeSeance, 10, 20, "dureeSeance");
    if (![
      10,
      15,
      20
    ].includes(d)) throw new ValidationError("Champ invalide : dureeSeance");
    out.dureeSeance = d;
  }
  return out;
}

// supabase/functions/save-plan/index.ts
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const user = await getUser(req);
  if (!user) return json(req, {
    error: "Non connect\xE9e"
  }, 401);
  try {
    const body = await req.json();
    let source = body.answers;
    if (source === void 0) {
      const { data } = await admin.from("onboarding_answers").select("answers").eq("user_id", user.id).maybeSingle();
      if (!data) return json(req, {
        error: "Bilan introuvable"
      }, 404);
      source = data.answers;
    }
    const answers = validateAnswers(source);
    const ajustements = validateAdjustments(body.adjustments);
    const plan = computePlan(answers, ajustements);
    const consentVersion = Deno.env.get("HEALTH_CONSENT_VERSION") ?? "2026-12";
    const { data: previous } = await admin.from("onboarding_answers").select("user_id").eq("user_id", user.id).maybeSingle();
    const results = await Promise.all([
      admin.from("profiles").upsert({
        id: user.id,
        prenom: answers.prenom,
        age: answers.age,
        rappels_actives: answers.rappels.actives,
        rappel_heure: answers.rappels.heure
      }),
      admin.from("onboarding_answers").upsert({
        user_id: user.id,
        answers,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      }),
      admin.from("plans").upsert({
        user_id: user.id,
        profil: plan.profil.id,
        proteines_jour: plan.proteinesJour,
        proteines_repas: plan.proteinesRepas,
        facteur_proteines: plan.facteurProteines,
        niveau: plan.niveau,
        seances_semaine: plan.seancesSemaine,
        duree_seance: plan.dureeSeance,
        priorites: plan.priorites,
        ajustements,
        computed_at: (/* @__PURE__ */ new Date()).toISOString()
      }),
      previous ? Promise.resolve({
        error: null
      }) : admin.from("health_consents").insert({
        user_id: user.id,
        granted: true,
        version: consentVersion
      })
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) throw failed.error;
    return json(req, {
      plan,
      firstSave: !previous
    });
  } catch (e) {
    if (e instanceof ValidationError) return json(req, {
      error: e.message
    }, 400);
    console.error("save-plan", diagnose(e), e);
    return json(req, {
      error: "Enregistrement impossible",
      code: diagnose(e)
    }, 500);
  }
});
