/**
 * Notifications web push sans dépendance : signature VAPID (RFC 8292) et
 * chiffrement aes128gcm (RFC 8291 / RFC 8188), avec WebCrypto (Deno, navigateurs, Node 20+).
 * Clés au format habituel (celui de `web-push generate-vapid-keys`) :
 * publique = point P-256 non compressé (65 octets), privée = d (32 octets), en base64url.
 */

export interface PushSubscriptionKeys {
  endpoint: string;
  p256dh: string; // base64url, 65 octets
  auth: string; // base64url, 16 octets
}

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string; // mailto:… ou https://…
}

const enc = new TextEncoder();
/** Octets sur un ArrayBuffer simple (exigé par les types WebCrypto / fetch récents). */
type Bytes = Uint8Array<ArrayBuffer>;
const bytes = (u: Uint8Array): Bytes => new Uint8Array(u) as Bytes;

export function b64urlEncode(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(s: string): Bytes {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length) as Bytes;
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const concat = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)) as Bytes;
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Bytes> {
  const k = await crypto.subtle.importKey("raw", bytes(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, bytes(data))) as Bytes;
}

/** Génère une paire de clés VAPID (à faire une seule fois). */
export async function generateVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicKey: b64urlEncode(pub), privateKey: jwk.d! };
}

function vapidJwk(keys: { publicKey: string; privateKey: string }): JsonWebKey {
  const pub = b64urlDecode(keys.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("Clé publique VAPID invalide");
  return {
    kty: "EC",
    crv: "P-256",
    x: b64urlEncode(pub.slice(1, 33)),
    y: b64urlEncode(pub.slice(33, 65)),
    d: keys.privateKey,
    ext: true,
  };
}

/** En-tête Authorization VAPID pour un endpoint donné. */
export async function vapidAuthorization(endpoint: string, keys: VapidKeys, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const aud = new URL(endpoint).origin;
  const header = b64urlEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64urlEncode(enc.encode(JSON.stringify({ aud, exp: nowSec + 12 * 3600, sub: keys.subject })));
  const key = await crypto.subtle.importKey("jwk", vapidJwk(keys), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  // WebCrypto renvoie déjà la signature au format JOSE (r || s, 64 octets).
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64urlEncode(sig)}, k=${keys.publicKey}`;
}

/** Chiffre le message pour un abonnement (aes128gcm). Sels et clé éphémère injectables pour les tests. */
export async function encryptPayload(
  sub: Pick<PushSubscriptionKeys, "p256dh" | "auth">,
  payload: Uint8Array,
  opts: { salt?: Uint8Array; serverKeys?: CryptoKeyPair } = {},
): Promise<Bytes> {
  const uaPublic = b64urlDecode(sub.p256dh);
  const authSecret = b64urlDecode(sub.auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error("Abonnement push invalide");
  if (payload.length > 3000) throw new Error("Message trop long");

  const server = opts.serverKeys ?? ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", server.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, server.privateKey, 256));

  // RFC 8291 §3.3-3.4
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hmac(prkKey, concat(keyInfo, new Uint8Array([1])));

  // RFC 8188 §2.2-2.3
  const salt = bytes(opts.salt ?? crypto.getRandomValues(new Uint8Array(16)));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);

  const plain = concat(payload, new Uint8Array([2])); // délimiteur du dernier (et seul) bloc
  const aes = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain));

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

export type PushResult = "ok" | "expired" | "error";

/** Envoie une notification. « expired » : l'abonnement n'existe plus, il faut le supprimer. */
export async function sendPush(
  sub: PushSubscriptionKeys,
  message: unknown,
  keys: VapidKeys,
  doFetch: typeof fetch = fetch,
): Promise<{ result: PushResult; status: number }> {
  const body = await encryptPayload(sub, enc.encode(JSON.stringify(message)));
  const res = await doFetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(sub.endpoint, keys),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(4 * 3600),
      Urgency: "normal",
    },
    body,
  });
  await res.body?.cancel().catch(() => undefined);
  if (res.status === 404 || res.status === 410) return { result: "expired", status: res.status };
  return { result: res.ok ? "ok" : "error", status: res.status };
}
