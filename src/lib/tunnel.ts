/**
 * Mesure du tunnel, étape par étape, sans aucune donnée personnelle :
 * - un identifiant de session aléatoire (aucun lien avec un compte ou un email) ;
 * - la source de la visite (paramètres UTM, site d'origine, navigateur intégré d'Instagram/Facebook/TikTok) ;
 * - la variante d'offre présentée (test A/B).
 * Jamais de réponse au bilan : seulement le nom de l'étape franchie.
 * Mesure d'audience strictement interne (non transmise à des tiers), conforme à
 * l'exemption de consentement de la CNIL pour les statistiques anonymes.
 */
import { getConsent } from "./consent";

const env = import.meta.env;
const SID_KEY = "hormyx.sid";
const ATTR_KEY = "hormyx.attrib";
const VARIANT_KEY = "hormyx.variant";

export type Variant = "A" | "B";
export interface Attribution {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  referrer: string | null;
  in_app: "instagram" | "facebook" | "tiktok" | null;
}

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Identifiant de session anonyme (gardé sur l'appareil, pour relier les étapes d'un même parcours). */
export function sessionId(): string {
  const s = store();
  let id = s?.getItem(SID_KEY) ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    id = uuid();
    s?.setItem(SID_KEY, id);
  }
  return id;
}

/** Navigateur intégré d'une app (là où arrive le trafic des pubs). */
export function detectInApp(ua: string): Attribution["in_app"] {
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A|\[FB/i.test(ua)) return "facebook";
  if (/musical_ly|TikTok|BytedanceWebview|trill_/i.test(ua)) return "tiktok";
  return null;
}

const clip = (v: string | null, n = 80) => (v ? v.trim().slice(0, n) || null : null);

/** Lit la source de la visite. Une nouvelle campagne (UTM) remplace l'ancienne ; sinon on garde la première. */
export function readAttribution(url: string, referrer: string, ua: string, previous: Attribution | null): Attribution {
  const q = new URL(url).searchParams;
  let ref: string | null = null;
  try {
    const host = referrer ? new URL(referrer).hostname.replace(/^www\./, "") : "";
    ref = host && host !== new URL(url).hostname.replace(/^www\./, "") ? host : null;
  } catch {
    ref = null;
  }
  const fromUrl = {
    source: clip(q.get("utm_source")),
    medium: clip(q.get("utm_medium")),
    campaign: clip(q.get("utm_campaign"), 120),
    content: clip(q.get("utm_content"), 120),
  };
  const inApp = detectInApp(ua);
  const hasCampaign = Boolean(fromUrl.source || fromUrl.campaign);
  if (!hasCampaign && previous) return { ...previous, in_app: inApp ?? previous.in_app, referrer: previous.referrer ?? ref };
  // Clic venant d'une pub Meta sans UTM : fbclid suffit à reconnaître la source.
  const source = fromUrl.source ?? (q.has("fbclid") ? "facebook" : null);
  return { ...fromUrl, source, referrer: ref, in_app: inApp };
}

export function attribution(): Attribution {
  const s = store();
  let previous: Attribution | null = null;
  try {
    previous = JSON.parse(s?.getItem(ATTR_KEY) ?? "null");
  } catch {
    previous = null;
  }
  if (typeof window === "undefined") return previous ?? { source: null, medium: null, campaign: null, content: null, referrer: null, in_app: null };
  const a = readAttribution(window.location.href, document.referrer, navigator.userAgent, previous);
  s?.setItem(ATTR_KEY, JSON.stringify(a));
  return a;
}

/** Variantes actives, réglées par VITE_OFFRES : « A » (défaut), « B », ou « A,B » pour un test A/B. */
export function activeVariants(raw: string | undefined = env.VITE_OFFRES): Variant[] {
  const v = (raw ?? "A")
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter((x): x is Variant => x === "A" || x === "B");
  return v.length ? [...new Set(v)] : ["A"];
}

/** Variante de cette visiteuse : tirée au sort une fois, puis toujours la même. */
export function variant(): Variant {
  const actives = activeVariants();
  const s = store();
  const saved = s?.getItem(VARIANT_KEY);
  if (saved && actives.includes(saved as Variant)) return saved as Variant;
  const pick = actives[Math.floor(Math.random() * actives.length)];
  s?.setItem(VARIANT_KEY, pick);
  return pick;
}

const LOGGED = /^(landing_view|onboarding_start|onboarding_complete|plan_view|paywall_view|lead_saved|checkout_start|bilan_step_\d{1,2})$/;

/** Enregistre une étape du tunnel (une seule fois par session et par étape, dédoublonné côté base). */
export function logEvent(event: string) {
  if (!LOGGED.test(event) || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return;
  const a = attribution();
  void fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/log_event`, {
    method: "POST",
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_session: sessionId(),
      p_event: event,
      p_source: a.source,
      p_medium: a.medium,
      p_campaign: a.campaign,
      p_content: a.content,
      p_referrer: a.referrer,
      p_in_app: a.in_app,
      p_variant: variant(),
    }),
    keepalive: true,
  }).catch(() => undefined);
}

const cookie = (name: string) => {
  try {
    return document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1] ?? null;
  } catch {
    return null;
  }
};

/**
 * Ce que le paiement transmet au serveur pour relier l'achat à la session et à la source.
 * Les identifiants Meta (_fbp, _fbc) ne sont joints QUE si la visiteuse a accepté la publicité.
 */
export function checkoutContext() {
  const a = attribution();
  const ads = Boolean(getConsent()?.publicite);
  return {
    sid: sessionId(),
    variant: variant(),
    source: a.source ?? a.referrer ?? "",
    medium: a.medium ?? "",
    campaign: a.campaign ?? "",
    content: a.content ?? "",
    in_app: a.in_app ?? "",
    ads,
    fbp: ads ? (cookie("_fbp") ?? "") : "",
    fbc: ads ? (cookie("_fbc") ?? "") : "",
    ua: ads ? navigator.userAgent : "",
  };
}
