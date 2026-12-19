import { describe, expect, it } from "vitest";
import { diagnoseUnreachable } from "./unreachable";

const base = "https://abc.supabase.co/";
const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  (async () => new Response(JSON.stringify(body), { status, headers })) as unknown as typeof fetch;

describe("diagnoseUnreachable", () => {
  it("fonction non déployée", async () => {
    const f = reply(404, { code: "NOT_FOUND", message: "Requested function was not found" }, { "sb-error-code": "NOT_FOUND" });
    expect(await diagnoseUnreachable(base, "create-checkout-session", f, true)).toBe(
      "fonction_non_deployee_create-checkout-session",
    );
  });
  it("Verify JWT activé", async () => {
    const f = reply(401, { code: "UNAUTHORIZED_NO_AUTH_HEADER", message: "Missing authorization header" });
    expect(await diagnoseUnreachable(base, "claim-checkout", f, true)).toBe("acces_refuse_claim-checkout");
  });
  it("plantage au démarrage", async () => {
    const f = reply(503, { code: "BOOT_ERROR", message: "Function failed to start" });
    expect(await diagnoseUnreachable(base, "x", f, true)).toBe("demarrage_impossible_x");
  });
  it("adresse du site refusée par la fonction", async () => {
    const f = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    expect(await diagnoseUnreachable(base, "x", f, true)).toBe("origine_non_autorisee_x");
  });
  it("hors ligne", async () => {
    expect(await diagnoseUnreachable(base, "x", reply(200, {}), false)).toBe("hors_ligne");
  });
  it("fonction déployée qui répond : cause inconnue", async () => {
    const f = reply(400, { error: "Renonciation au droit de rétractation requise" });
    expect(await diagnoseUnreachable(base, "x", f, true)).toBe("fonction_injoignable_x");
  });
  it("URL appelée sans double barre", async () => {
    let called = "";
    const f = (async (u: string) => {
      called = u;
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    await diagnoseUnreachable(base, "save-plan", f, true);
    expect(called).toBe("https://abc.supabase.co/functions/v1/save-plan");
  });
});
