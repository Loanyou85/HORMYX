/**
 * Suivi des événements (PostHog, Meta Pixel, TikTok Pixel).
 *
 * - Chaque outil n'est chargé qu'après consentement (voir consent.ts).
 * - DONNÉES DE SANTÉ : on n'envoie JAMAIS les réponses du bilan (règles, symptômes,
 *   poids…) aux pixels publicitaires. Seuls le nom de l'événement et, pour l'achat,
 *   la valeur sont transmis.
 */
import { getConsent, onConsentChange, type Consent } from "./consent";

export type EventName =
  | "landing_view"
  | "landing_view_inapp"
  | "onboarding_start"
  | "onboarding_start_age"
  | "landing_cta"
  | `onboarding_step_${string}`
  | "onboarding_complete"
  | "plan_view"
  | "account_created"
  | "paywall_view"
  | "checkout_start"
  | "purchase"
  | "first_scan"
  | "first_workout"
  | "checkin_done"
  | "day7_active"
  | "subscription_cancelled"
  | "weekly_check_done"
  | "report_created"
  | "coach_open"
  | "coach_message"
  | "subscription_paused";

type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    ttq?: { track: (e: string, p?: object) => void; page: () => void; load: (id: string) => void } & Record<string, unknown>;
    TiktokAnalyticsObject?: string;
  }
}

const env = import.meta.env;
let posthog: typeof import("posthog-js").default | null = null;
let loaded = { mesure: false, publicite: false };

async function loadMesure() {
  if (loaded.mesure || !env.VITE_POSTHOG_KEY) return;
  loaded.mesure = true;
  const mod = await import("posthog-js");
  posthog = mod.default;
  posthog.init(env.VITE_POSTHOG_KEY, {
    api_host: env.VITE_POSTHOG_HOST || "https://eu.i.posthog.com",
    persistence: "localStorage+cookie",
    capture_pageview: true,
    autocapture: false,
    disable_session_recording: true, // pas d'enregistrement d'écran : saisies de santé
  });
}

function injectScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function loadPublicite() {
  if (loaded.publicite) return;
  loaded.publicite = true;
  const metaId = env.VITE_META_PIXEL_ID;
  if (metaId && !window.fbq) {
    const q: unknown[] = [];
    const fbq = (...args: unknown[]) => {
      const f = fbq as unknown as { callMethod?: (...a: unknown[]) => void };
      if (f.callMethod) f.callMethod(...args);
      else q.push(args);
    };
    Object.assign(fbq, { queue: q, push: fbq, loaded: true, version: "2.0" });
    window.fbq = fbq;
    window._fbq = fbq;
    injectScript("https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", metaId);
    window.fbq("track", "PageView");
  }
  const ttId = env.VITE_TIKTOK_PIXEL_ID;
  if (ttId && !window.ttq) {
    // Snippet officiel TikTok, condensé
    const w = window as unknown as Record<string, unknown>;
    w.TiktokAnalyticsObject = "ttq";
    const ttq: unknown[] & Record<string, unknown> = Object.assign([], {}) as never;
    const methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
    methods.forEach((m) => {
      ttq[m] = (...args: unknown[]) => ttq.push([m, ...args]);
    });
    ttq.load = (id: string) => {
      ttq._i = { [id]: [] };
      injectScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}&lib=ttq`);
    };
    window.ttq = ttq as unknown as Window["ttq"];
    window.ttq!.load(ttId);
    window.ttq!.page();
  }
}

function apply(c: Consent | null) {
  if (c?.mesure) void loadMesure();
  if (c?.publicite) loadPublicite();
  if (c && !c.mesure && posthog) posthog.opt_out_capturing();
}

export function initAnalytics() {
  apply(getConsent());
  onConsentChange(apply);
}

const META_STANDARD: Partial<Record<string, string>> = {
  account_created: "CompleteRegistration",
  checkout_start: "InitiateCheckout",
  purchase: "Purchase",
  onboarding_complete: "Lead",
};
const TIKTOK_STANDARD: Partial<Record<string, string>> = {
  account_created: "CompleteRegistration",
  checkout_start: "InitiateCheckout",
  purchase: "CompletePayment",
  onboarding_complete: "SubmitForm",
};

/** Seuls ces événements partent vers les régies publicitaires (pas de détail d'onboarding). */
const AD_EVENTS = new Set(["landing_view", "onboarding_start", "onboarding_complete", "plan_view", "account_created", "paywall_view", "checkout_start", "purchase"]);

/**
 * Compteurs d'audience anonymes pour la page admin (visites, entonnoir) : un simple +1 par jour,
 * sans cookie ni identifiant, une fois par visite et par étape. L'achat, la pause et la
 * résiliation sont comptés par le serveur.
 */
const FUNNEL = new Set(["landing_view", "landing_view_inapp", "onboarding_start", "onboarding_complete", "plan_view", "paywall_view", "checkout_start"]);
/** Une étape du bilan franchie (« onboarding_step_<id> ») : sert à voir à quelle question on abandonne. Aucune réponse n'est envoyée. */
const STEP_EVENT = /^onboarding_step_[a-z_]{1,30}$/;

/** Navigateur intégré d'Instagram ou de Facebook (trafic des pubs Meta). */
export function isInAppBrowser(): boolean {
  return typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);
}

function bumpFunnel(event: string) {
  if ((!FUNNEL.has(event) && !STEP_EVENT.test(event)) || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return;
  const key = `hormyx.compte.${event}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    return;
  }
  // Appel REST direct : n'embarque pas le client Supabase dans la page d'accueil.
  void fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/bump_funnel`, {
    method: "POST",
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_event: event }),
    keepalive: true,
  }).catch(() => undefined);
}

export function track(event: EventName, props: Props = {}) {
  if (import.meta.env.DEV) console.debug("[track]", event, props);
  bumpFunnel(event);
  const c = getConsent();
  if (c?.mesure && posthog) posthog.capture(event, props);
  if (c?.publicite && AD_EVENTS.has(event)) {
    const value = event === "purchase" ? { value: 12.99, currency: "EUR" } : undefined;
    const meta = META_STANDARD[event];
    if (window.fbq) meta ? window.fbq("track", meta, value) : window.fbq("trackCustom", event);
    if (window.ttq) window.ttq.track(TIKTOK_STANDARD[event] ?? event, value);
  }
}
