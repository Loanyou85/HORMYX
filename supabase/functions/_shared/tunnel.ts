/**
 * Offres, rattachement de l'achat à la session du tunnel, et envoi de l'achat
 * à Meta (API Conversions). Fonctions pures, testées dans tunnel.test.ts.
 *
 * Offres (variable OFFRES, la même que VITE_OFFRES côté site) :
 *  - A : 12,99 €/mois (avec STRIPE_TRIAL_DAYS jours d'essai gratuit s'il est réglé) ;
 *  - B : 7 jours d'essai à 1 €, puis 12,99 €/mois ;
 *  - annuel : prix STRIPE_PRICE_ID_ANNUEL, proposé quelle que soit la variante.
 */

export type Variant = "A" | "B";
export type Formule = "mensuel" | "annuel";

export function parseVariants(raw: string | undefined | null): Variant[] {
  const v = (raw ?? "A")
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter((x): x is Variant => x === "A" || x === "B");
  return v.length ? [...new Set(v)] : ["A"];
}

export interface OfferInput {
  variant: unknown;
  formule: unknown;
  offresEnv: string | undefined;
  trialDaysEnv: string | undefined;
  monthlyPrice: string;
  annualPrice: string | undefined;
}

export interface Offer {
  variant: Variant;
  formule: Formule;
  lineItems: Array<
    | { price: string; quantity: 1 }
    | { price_data: { currency: "eur"; unit_amount: number; product_data: { name: string } }; quantity: 1 }
  >;
  trialDays: number;
  message: string;
}

export const ESSAI_B = { jours: 7, centimes: 100 };

/** Le navigateur propose une variante ; le serveur ne l'accepte que si elle est active. */
export function resolveOffer(i: OfferInput): Offer {
  const actives = parseVariants(i.offresEnv);
  const variant: Variant = (i.variant === "A" || i.variant === "B") && actives.includes(i.variant) ? i.variant : actives[0];
  if (i.formule === "annuel") {
    if (!i.annualPrice) throw new Error("Variable d'environnement manquante : STRIPE_PRICE_ID_ANNUEL");
    return {
      variant,
      formule: "annuel",
      lineItems: [{ price: i.annualPrice, quantity: 1 }],
      trialDays: 0,
      message: "Prélèvement aujourd'hui pour un an, puis chaque année. Résiliable à tout moment depuis votre profil.",
    };
  }
  if (variant === "B") {
    return {
      variant,
      formule: "mensuel",
      lineItems: [
        { price: i.monthlyPrice, quantity: 1 },
        // Facturé une fois, tout de suite, pendant que l'abonnement est en essai.
        { price_data: { currency: "eur", unit_amount: ESSAI_B.centimes, product_data: { name: `Essai ${ESSAI_B.jours} jours HORMYX` } }, quantity: 1 },
      ],
      trialDays: ESSAI_B.jours,
      message: `1 € aujourd'hui pour ${ESSAI_B.jours} jours d'essai, puis 12,99 € par mois. Résiliable à tout moment depuis votre profil, sans frais pendant l'essai.`,
    };
  }
  const trialDays = Math.max(0, Math.min(30, Number(i.trialDaysEnv ?? 0) || 0));
  return {
    variant,
    formule: "mensuel",
    lineItems: [{ price: i.monthlyPrice, quantity: 1 }],
    trialDays,
    message:
      trialDays > 0
        ? `Essai gratuit de ${trialDays} jours, puis 12,99 € par mois. Résiliable à tout moment depuis votre profil.`
        : "Prélèvement de 12,99 € aujourd'hui, puis chaque mois. Résiliable à tout moment depuis votre profil.",
  };
}

const str = (v: unknown, n: number, re?: RegExp) => {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, n);
  return re && !re.test(s) ? "" : s;
};

/**
 * Métadonnées Stripe de la session de paiement : de quoi rattacher l'achat à la session
 * anonyme du tunnel et à sa source. Aucune donnée de santé. Les identifiants Meta ne
 * sont gardés que si la visiteuse a accepté la publicité.
 */
export function checkoutMetadata(ctx: unknown, offer: Pick<Offer, "variant" | "formule">): Record<string, string> {
  const c = (ctx && typeof ctx === "object" ? ctx : {}) as Record<string, unknown>;
  const ads = c.ads === true;
  const meta: Record<string, string> = {
    sid: str(c.sid, 36, /^[0-9a-f-]{36}$/i),
    variant: offer.variant,
    formule: offer.formule,
    source: str(c.source, 80),
    medium: str(c.medium, 80),
    campaign: str(c.campaign, 120),
    content: str(c.content, 120),
    in_app: ["instagram", "facebook", "tiktok"].includes(c.in_app as string) ? (c.in_app as string) : "",
    ads: ads ? "1" : "",
    fbp: ads ? str(c.fbp, 120, /^fb\.\d\.\d+\.[\w-]+$/) : "",
    fbc: ads ? str(c.fbc, 300, /^fb\.\d\.\d+\.[\w-]+$/) : "",
    ua: ads ? str(c.ua, 400) : "",
  };
  // Stripe refuse les valeurs vides inutiles : on ne garde que ce qui est renseigné.
  return Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== ""));
}

/** Identifiant commun navigateur / serveur : Meta ne compte l'achat qu'une fois. */
export const purchaseEventId = (checkoutSessionId: string) => `purchase_${checkoutSessionId}`;

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface PurchaseInput {
  checkoutSessionId: string;
  created: number; // secondes
  amountTotal: number | null; // centimes
  currency: string | null;
  email: string | null;
  metadata: Record<string, string>;
  siteUrl: string;
}

/**
 * Événement Purchase pour l'API Conversions de Meta. null si la visiteuse n'a pas
 * accepté la publicité. Contenu : montant, devise, identifiants hachés. Rien sur le bilan.
 */
export async function capiPurchase(p: PurchaseInput): Promise<Record<string, unknown> | null> {
  if (p.metadata.ads !== "1") return null;
  const user_data: Record<string, unknown> = {};
  if (p.email) user_data.em = [await sha256(p.email.trim().toLowerCase())];
  if (p.metadata.fbp) user_data.fbp = p.metadata.fbp;
  if (p.metadata.fbc) user_data.fbc = p.metadata.fbc;
  if (p.metadata.ua) user_data.client_user_agent = p.metadata.ua;
  return {
    event_name: "Purchase",
    event_time: p.created,
    event_id: purchaseEventId(p.checkoutSessionId),
    action_source: "website",
    event_source_url: `${p.siteUrl.replace(/\/+$/, "")}/merci`,
    user_data,
    custom_data: { value: (p.amountTotal ?? 0) / 100, currency: (p.currency ?? "eur").toUpperCase() },
  };
}
