import { describe, expect, it } from "vitest";
import { capiPurchase, checkoutMetadata, parseVariants, purchaseEventId, resolveOffer } from "./tunnel.ts";
import { activeVariants, detectInApp, readAttribution } from "../../../src/lib/tunnel.ts";

const base = { offresEnv: "A,B", trialDaysEnv: "0", monthlyPrice: "price_mensuel", annualPrice: "price_annuel" };

describe("offres", () => {
  it("A : 12,99 €/mois, sans essai par défaut", () => {
    const o = resolveOffer({ ...base, variant: "A", formule: "mensuel" });
    expect(o.lineItems).toEqual([{ price: "price_mensuel", quantity: 1 }]);
    expect(o.trialDays).toBe(0);
  });

  it("B : 1 € tout de suite + 7 jours d'essai, puis le prix mensuel", () => {
    const o = resolveOffer({ ...base, variant: "B", formule: "mensuel" });
    expect(o.trialDays).toBe(7);
    expect(o.lineItems[0]).toEqual({ price: "price_mensuel", quantity: 1 });
    expect(o.lineItems[1]).toMatchObject({ price_data: { currency: "eur", unit_amount: 100 } });
    expect(o.message).toContain("1 €");
  });

  it("une variante non activée côté serveur retombe sur la première active", () => {
    expect(resolveOffer({ ...base, offresEnv: "A", variant: "B", formule: "mensuel" }).variant).toBe("A");
    expect(resolveOffer({ ...base, offresEnv: undefined, variant: "Z", formule: "mensuel" }).variant).toBe("A");
  });

  it("annuel : prix annuel, sans essai ; erreur claire s'il n'est pas configuré", () => {
    const o = resolveOffer({ ...base, variant: "B", formule: "annuel" });
    expect(o.formule).toBe("annuel");
    expect(o.lineItems).toEqual([{ price: "price_annuel", quantity: 1 }]);
    expect(o.trialDays).toBe(0);
    expect(() => resolveOffer({ ...base, annualPrice: undefined, variant: "A", formule: "annuel" })).toThrow(/STRIPE_PRICE_ID_ANNUEL/);
  });

  it("même lecture des variantes côté site et côté serveur", () => {
    for (const raw of [undefined, "", "A", "B", "a, b", "A,B,B", "X"]) expect(activeVariants(raw)).toEqual(parseVariants(raw));
  });
});

describe("métadonnées du paiement", () => {
  const ctx = { sid: "0b8f3c1e-1111-4222-8333-444455556666", source: "facebook", medium: "paid", campaign: "bilan", in_app: "instagram", ads: true, fbp: "fb.1.1700000000.123456", fbc: "fb.1.1700000000.AbC-123", ua: "Mozilla/5.0" };

  it("garde la session, la source et l'offre", () => {
    const m = checkoutMetadata(ctx, { variant: "B", formule: "mensuel" });
    expect(m).toMatchObject({ sid: ctx.sid, source: "facebook", in_app: "instagram", variant: "B", formule: "mensuel", ads: "1", fbp: ctx.fbp });
  });

  it("sans accord publicité : aucun identifiant Meta", () => {
    const m = checkoutMetadata({ ...ctx, ads: false }, { variant: "A", formule: "mensuel" });
    expect(m.ads).toBeUndefined();
    expect(m.fbp).toBeUndefined();
    expect(m.fbc).toBeUndefined();
    expect(m.ua).toBeUndefined();
  });

  it("ignore ce qui est mal formé ou trop long", () => {
    const m = checkoutMetadata({ sid: "pas-un-uuid", in_app: "pirate", source: "x".repeat(500), fbp: "<script>", ads: true }, { variant: "A", formule: "mensuel" });
    expect(m.sid).toBeUndefined();
    expect(m.in_app).toBeUndefined();
    expect(m.source).toHaveLength(80);
    expect(m.fbp).toBeUndefined();
    for (const v of Object.values(m)) expect(v.length).toBeLessThanOrEqual(500);
  });
});

describe("API Conversions Meta", () => {
  const input = {
    checkoutSessionId: "cs_123",
    created: 1700000000,
    amountTotal: 1299,
    currency: "eur",
    email: " Claire@Exemple.fr ",
    siteUrl: "https://hormyx.io/",
  };

  it("rien n'est envoyé sans accord publicité", async () => {
    expect(await capiPurchase({ ...input, metadata: {} })).toBeNull();
  });

  it("Purchase dédoublonné avec le navigateur, email haché, aucune donnée de santé", async () => {
    const e = await capiPurchase({ ...input, metadata: { ads: "1", fbp: "fb.1.1.2", variant: "A", source: "facebook" } });
    expect(e).not.toBeNull();
    expect(e!.event_name).toBe("Purchase");
    expect(e!.event_id).toBe(purchaseEventId("cs_123"));
    expect(e!.custom_data).toEqual({ value: 12.99, currency: "EUR" });
    const ud = e!.user_data as Record<string, unknown>;
    expect((ud.em as string[])[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(e)).not.toMatch(/claire|exemple|regles|symptom|poids|bilan/i);
  });
});

describe("source de la visite", () => {
  const ig = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0";
  const fb = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.0;]";

  it("reconnaît les navigateurs intégrés", () => {
    expect(detectInApp(ig)).toBe("instagram");
    expect(detectInApp(fb)).toBe("facebook");
    expect(detectInApp("Mozilla/5.0 (iPhone) Safari/604.1")).toBeNull();
  });

  it("lit les UTM, le site d'origine, et garde la campagne au retour direct", () => {
    const a = readAttribution("https://hormyx.io/?utm_source=facebook&utm_campaign=bilan", "https://l.instagram.com/", ig, null);
    expect(a).toMatchObject({ source: "facebook", campaign: "bilan", referrer: "l.instagram.com", in_app: "instagram" });
    const retour = readAttribution("https://hormyx.io/plan", "", "Mozilla/5.0 Safari", a);
    expect(retour.source).toBe("facebook");
    expect(retour.campaign).toBe("bilan");
  });

  it("fbclid sans UTM : source facebook ; même site : pas de référent", () => {
    const a = readAttribution("https://hormyx.io/?fbclid=xyz", "https://hormyx.io/bilan", "Safari", null);
    expect(a.source).toBe("facebook");
    expect(a.referrer).toBeNull();
  });
});
