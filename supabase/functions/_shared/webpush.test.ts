import { createECDH, createPublicKey, verify } from "node:crypto";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { b64urlDecode, b64urlEncode, encryptPayload, generateVapidKeys, sendPush, vapidAuthorization } from "./webpush";

const require = createRequire(import.meta.url);
// Bibliothèques de référence (implémentation utilisée par web-push) : vérifient l'interopérabilité.
const ece = require("http_ece") as { decrypt: (buf: Buffer, params: Record<string, unknown>) => Buffer };
const webpush = require("web-push") as { generateVAPIDKeys: () => { publicKey: string; privateKey: string } };

function browserSubscription() {
  const ua = createECDH("prime256v1");
  ua.generateKeys();
  const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16)));
  return { ua, p256dh: b64urlEncode(ua.getPublicKey()), auth: b64urlEncode(auth), authBuf: auth };
}

describe("chiffrement aes128gcm", () => {
  it("le message est déchiffrable par la bibliothèque de référence (comme le ferait le navigateur)", async () => {
    const s = browserSubscription();
    const msg = JSON.stringify({ title: "HORMYX", body: "Claire, 10 secondes pour votre check-in du jour ?" });
    const body = await encryptPayload(s, new TextEncoder().encode(msg));
    const plain = ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: s.ua, authSecret: s.authBuf });
    expect(plain.toString("utf8")).toBe(msg);
  });
  it("en-tête RFC 8188 : sel, taille de bloc 4096, clé publique du serveur", async () => {
    const s = browserSubscription();
    const body = await encryptPayload(s, new TextEncoder().encode("x"));
    expect(new DataView(body.buffer, body.byteOffset).getUint32(16)).toBe(4096);
    expect(body[20]).toBe(65);
    expect(body[21]).toBe(4);
  });
  it("refuse un abonnement invalide", async () => {
    await expect(encryptPayload({ p256dh: "abc", auth: "def" }, new Uint8Array([1]))).rejects.toThrow();
  });
});

describe("VAPID", () => {
  it("signe un jeton vérifiable avec la clé publique (clés générées ici ou par web-push)", async () => {
    for (const keys of [await generateVapidKeys(), webpush.generateVAPIDKeys()]) {
      const auth = await vapidAuthorization("https://fcm.googleapis.com/fcm/send/abc", { ...keys, subject: "mailto:bonjour@hormyx.io" }, 1_800_000_000);
      const m = auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/)!;
      expect(m[4]).toBe(keys.publicKey);
      const claims = JSON.parse(Buffer.from(b64urlDecode(m[2])).toString());
      expect(claims).toEqual({ aud: "https://fcm.googleapis.com", exp: 1_800_000_000 + 12 * 3600, sub: "mailto:bonjour@hormyx.io" });
      const pub = b64urlDecode(keys.publicKey);
      const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33)) }, format: "jwk" });
      const ok = verify("sha256", Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(b64urlDecode(m[3])));
      expect(ok).toBe(true);
    }
  });
  it("refuse une clé publique mal copiée", async () => {
    await expect(vapidAuthorization("https://x.test/a", { publicKey: "abcd", privateKey: "efgh", subject: "mailto:a@b.c" })).rejects.toThrow(/VAPID/);
  });
});

describe("sendPush", () => {
  const keysP = generateVapidKeys();
  const sub = () => {
    const s = browserSubscription();
    return { endpoint: "https://push.example/abc", p256dh: s.p256dh, auth: s.auth };
  };
  it("envoie avec les bons en-têtes", async () => {
    const keys = { ...(await keysP), subject: "mailto:bonjour@hormyx.io" };
    let seen: RequestInit | undefined;
    const r = await sendPush(sub(), { title: "t" }, keys, (async (_u: string, init: RequestInit) => {
      seen = init;
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch);
    expect(r.result).toBe("ok");
    const h = seen!.headers as Record<string, string>;
    expect(h["Content-Encoding"]).toBe("aes128gcm");
    expect(h.Authorization).toMatch(/^vapid t=/);
    expect(Number(h.TTL)).toBeGreaterThan(0);
  });
  it("signale un abonnement expiré (410) pour le supprimer", async () => {
    const keys = { ...(await keysP), subject: "mailto:bonjour@hormyx.io" };
    const r = await sendPush(sub(), { title: "t" }, keys, (async () => new Response("gone", { status: 410 })) as unknown as typeof fetch);
    expect(r.result).toBe("expired");
  });
});
