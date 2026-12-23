import { readFileSync } from "node:fs";
import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { emptyAnswers } from "./plan.ts";
import { canClaimCheckout, grantsAccess, isForProduct, subscriptionToRow } from "./stripe-sync.ts";
import { validateAdjustments, validateAnswers, ValidationError } from "./validate.ts";

const valid = {
  ...emptyAnswers,
  prenom: "  Claire ",
  age: 52,
  consentementSante: true,
  regles: "irregulieres",
  gene: ["ventre", "fatigue"],
  duree: "1_2ans",
  essaye: ["regime"],
  tailleCm: 165,
  poidsKg: 74,
  tourTailleCm: null,
  objectif: "ventre",
  activite: "marche",
  renfo: "jamais",
  petitDej: "cafe",
  grignotage: "parfois",
  sommeil: "mauvais",
  alimentation: ["peu_viande"],
  temps: 15,
  frein: ["infos"],
};

describe("calcul identique navigateur / serveur", () => {
  it("_shared/plan.ts est la copie de src/lib/plan.ts (npm run sync:shared)", () => {
    const src = readFileSync("src/lib/plan.ts", "utf8");
    const shared = readFileSync("supabase/functions/_shared/plan.ts", "utf8");
    expect(shared.endsWith(src)).toBe(true);
  });
});

describe("validateAnswers", () => {
  it("accepte des réponses complètes et nettoie le prénom", () => {
    const a = validateAnswers(valid);
    expect(a.prenom).toBe("Claire");
    expect(a.gene).toEqual(["ventre", "fatigue"]);
  });
  it("bilan court : accepte l'absence des questions retirées", () => {
    const a = validateAnswers({ ...valid, duree: null, essaye: [], petitDej: null, frein: [] });
    expect(a.duree).toBeNull();
    expect(a.petitDej).toBeNull();
    const { duree: _d, essaye: _e, frein: _f, petitDej: _p, ...short } = valid;
    expect(validateAnswers(short).frein).toEqual([]);
    expect(() => validateAnswers({ ...valid, duree: "toujours" })).toThrow(ValidationError);
  });
  it("refuse sans consentement données de santé", () => {
    expect(() => validateAnswers({ ...valid, consentementSante: false })).toThrow(ValidationError);
  });
  it("refuse une valeur inconnue ou plus de 3 gênes", () => {
    expect(() => validateAnswers({ ...valid, objectif: "maigrir_vite" })).toThrow(ValidationError);
    expect(() => validateAnswers({ ...valid, gene: ["ventre", "kilos", "fatigue", "sommeil"] })).toThrow(ValidationError);
  });
  it("refuse un poids hors limites", () => {
    expect(() => validateAnswers({ ...valid, poidsKg: 500 })).toThrow(ValidationError);
  });
  it("ignore les champs non prévus", () => {
    const a = validateAnswers({ ...valid, isAdmin: true }) as unknown as Record<string, unknown>;
    expect(a.isAdmin).toBeUndefined();
  });
  it("ajustements : bornés et arrondis à 5 g", () => {
    expect(validateAdjustments({ proteinesJour: 92 })).toEqual({ proteinesJour: 90 });
    expect(() => validateAdjustments({ dureeSeance: 12 })).toThrow(ValidationError);
  });
});

describe("abonnements Stripe", () => {
  const base = {
    id: "sub_1",
    status: "active",
    customer: "cus_1",
    cancel_at_period_end: false,
    canceled_at: null,
    pause_collection: null,
    items: { data: [{ price: { id: "price_1" }, current_period_end: 1_800_000_000 }] },
  };
  it("convertit un abonnement (fin de période portée par l'item)", () => {
    const row = subscriptionToRow(base, "u1");
    expect(row).toMatchObject({ id: "sub_1", user_id: "u1", stripe_customer_id: "cus_1", price_id: "price_1", paused: false });
    expect(row.current_period_end).toBe(new Date(1_800_000_000_000).toISOString());
    expect(grantsAccess(row)).toBe(true);
  });
  it("ancienne API : fin de période sur l'abonnement", () => {
    const row = subscriptionToRow({ ...base, current_period_end: 1_700_000_000, items: { data: [{ price: { id: "p" } }] } }, "u1");
    expect(row.current_period_end).toBe(new Date(1_700_000_000_000).toISOString());
  });
  it("pas d'accès si résilié, impayé ou en pause", () => {
    expect(grantsAccess(subscriptionToRow({ ...base, status: "canceled" }, "u"))).toBe(false);
    expect(grantsAccess(subscriptionToRow({ ...base, status: "past_due" }, "u"))).toBe(false);
    expect(grantsAccess(subscriptionToRow({ ...base, pause_collection: { behavior: "void" } }, "u"))).toBe(false);
    expect(grantsAccess(subscriptionToRow({ ...base, status: "trialing" }, "u"))).toBe(true);
  });
  it("connexion automatique : seulement si payé, et dans les 24 h", () => {
    const now = 2_000_000_000;
    expect(canClaimCheckout({ status: "complete", payment_status: "paid", created: now - 60 }, now)).toBe(true);
    expect(canClaimCheckout({ status: "complete", payment_status: "no_payment_required", created: now - 60 }, now)).toBe(true);
    expect(canClaimCheckout({ status: "open", payment_status: "unpaid", created: now - 60 }, now)).toBe(false);
    expect(canClaimCheckout({ status: "complete", payment_status: "paid", created: now - 25 * 3600 }, now)).toBe(false);
  });
});

describe("signature des webhooks Stripe", () => {
  const stripe = new Stripe("sk_test_dummy");
  const secret = "whsec_test_secret";
  const payload = JSON.stringify({ id: "evt_1", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } });
  const provider = Stripe.createSubtleCryptoProvider();

  it("accepte un événement correctement signé", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    const event = await stripe.webhooks.constructEventAsync(payload, header, secret, undefined, provider);
    expect(event.id).toBe("evt_1");
  });
  it("refuse un événement falsifié", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    const forged = payload.replace("sub_1", "sub_2");
    await expect(stripe.webhooks.constructEventAsync(forged, header, secret, undefined, provider)).rejects.toThrow();
  });
});

describe("compte Stripe partagé", () => {
  const sub = (product: string | { id: string } | null) => ({ items: { data: [{ price: { id: "price_x", product } }] } });
  it("reconnaît un abonnement HORMYX, quel que soit son prix", () => {
    expect(isForProduct(sub("prod_hormyx"), "prod_hormyx")).toBe(true);
    expect(isForProduct(sub({ id: "prod_hormyx" }), "prod_hormyx")).toBe(true);
  });
  it("ignore l'abonnement d'un autre site", () => {
    expect(isForProduct(sub("prod_autre"), "prod_hormyx")).toBe(false);
    expect(isForProduct(sub(null), "prod_hormyx")).toBe(false);
    expect(isForProduct({ items: { data: [] } }, "prod_hormyx")).toBe(false);
  });
});
