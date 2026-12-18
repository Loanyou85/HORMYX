/**
 * Consentement cookies conforme CNIL :
 * - rien n'est déposé avant le choix ;
 * - refuser est aussi simple qu'accepter ;
 * - choix conservé 6 mois, puis redemandé.
 */
export interface Consent {
  mesure: boolean; // PostHog
  publicite: boolean; // Meta Pixel, TikTok Pixel
  date: string;
}

const KEY = "hormyx.consent.v1";
const SIX_MONTHS = 1000 * 60 * 60 * 24 * 182;
const listeners = new Set<(c: Consent | null) => void>();

export function getConsent(): Consent | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as Consent | null;
    if (!c || Date.now() - new Date(c.date).getTime() > SIX_MONTHS) return null;
    return c;
  } catch {
    return null;
  }
}

export function setConsent(mesure: boolean, publicite: boolean) {
  const c: Consent = { mesure, publicite, date: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(c));
  listeners.forEach((l) => l(c));
}

export function onConsentChange(fn: (c: Consent | null) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Rouvre le bandeau (lien « Cookies » du footer). */
export function reopenConsent() {
  window.dispatchEvent(new CustomEvent("hormyx:open-consent"));
}
