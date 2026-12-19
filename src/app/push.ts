/**
 * Notifications de rappel (web push) sur ce téléphone / navigateur.
 * - Android / ordinateur : fonctionne dans le navigateur.
 * - iPhone : uniquement depuis l'app installée sur l'écran d'accueil (iOS 16.4+).
 * Sans notifications, le rappel part par email.
 */
import { supabase } from "../lib/supabase";

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "";

export type PushStatus =
  | "active" // notifications activées sur cet appareil
  | "off" // possible, pas encore activées
  | "denied" // refusées dans les réglages du navigateur
  | "ios_install" // iPhone : installer l'app d'abord
  | "unsupported" // navigateur sans notifications
  | "not_configured"; // clé VAPID absente (site pas encore branché)

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register("/sw.js");
}

async function saveSubscription(sub: PushSubscription) {
  if (!supabase) return;
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) return;
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
  if (error) throw new Error("Enregistrement impossible. Vérifiez votre connexion.");
}

export async function pushStatus(): Promise<PushStatus> {
  if (!VAPID) return "not_configured";
  if (isIos() && !isStandalone()) return "ios_install";
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "active" : "off";
}

/** Demande l'autorisation puis abonne cet appareil. */
export async function enablePush(): Promise<PushStatus> {
  const status = await pushStatus();
  if (status !== "off" && status !== "active") return status;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }));
  await saveSubscription(sub);
  return "active";
}

/** Désactive les notifications sur cet appareil (le rappel passera par email). */
export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  if (supabase) await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe().catch(() => false);
}

/** Si l'autorisation est déjà donnée, renvoie l'abonnement au serveur (il peut changer). Silencieux. */
export async function syncPush(): Promise<void> {
  try {
    if ((await pushStatus()) !== "active") return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await saveSubscription(sub);
  } catch {
    /* sans importance : le rappel passera par email */
  }
}
