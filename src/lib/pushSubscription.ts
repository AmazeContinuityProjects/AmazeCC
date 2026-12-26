import { getAssetPath } from "./utils";

/**
 * The browser's push subscription, tied to the API's own key. A browser only
 * accepts pushes signed with the key it subscribed with, so the app asks the
 * server for it instead of keeping a copy that can differ.
 */

/** Fired on `window` when this browser is signed up, so reminders upload straight away. */
export const PUSH_ON_EVENT = "amazecc-push-on";

/** Used only while the server does not send reminders. */
const FALLBACK_KEY = "BPWVsRBGW3upzaJFeMS2vd-U8YheUIu7_d1h4zQKqPv7KH-s27CnpGlZHKnjy0aVqTQmQUjCMIk3LITlQsBZuy8";

export function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** The server's key; null when it does not send reminders. Throws when it cannot be reached. */
export async function serverPushKey(): Promise<string | null> {
  const { apiRequest } = await import("./sync-engine/request-layer");
  try {
    const res = await apiRequest("notifications/reminders", { method: "GET" });
    return typeof res?.publicKey === "string" && res.publicKey ? res.publicKey : null;
  } catch (e) {
    if ((e as { status?: number })?.status === 404 || /404|not.found/i.test(String((e as Error)?.message))) return null;
    throw e;
  }
}

/** Whether a subscription was made with this key. Browsers that do not say are trusted. */
export function usesKey(sub: PushSubscription, key: string): boolean {
  const have = sub.options?.applicationServerKey;
  if (!have) return true;
  const a = new Uint8Array(have);
  const b = keyBytes(key);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Keeps a subscription that fits the key, or replaces it. */
export async function subscribeWithKey(reg: ServiceWorkerRegistration, key: string): Promise<PushSubscription> {
  const existing = await reg.pushManager.getSubscription();
  if (existing) {
    if (usesKey(existing, key)) return existing;
    await existing.unsubscribe();
  }
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

/** A key someone pasted, or null if it is not a push key (65 bytes, starting with 4). */
export function cleanKey(key: string | undefined): string | null {
  const text = key?.trim().replace(/=+$/, "") ?? "";
  if (!/^[A-Za-z0-9_+/-]+$/.test(text)) return null;
  try {
    const bytes = keyBytes(text);
    return bytes.length === 65 && bytes[0] === 4 ? text : null;
  } catch {
    return null;
  }
}

/** Turns push on for this browser. A valid key of the student's own comes first. Notification permission must be granted already. */
export async function subscribeToPush(customKey?: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register(getAssetPath("/sw.js"));
  const reg = await navigator.serviceWorker.ready;
  const key =
    cleanKey(customKey) ||
    (await serverPushKey().catch(() => null)) ||
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    FALLBACK_KEY;
  const sub = await subscribeWithKey(reg, key);
  window.dispatchEvent(new Event(PUSH_ON_EVENT));
  return sub;
}

/** Asks the server to forget this browser and its reminders. */
export async function forgetReminders(sub: PushSubscription): Promise<void> {
  const { endpoint, keys } = sub.toJSON();
  if (!endpoint || !keys?.auth || !keys.p256dh) return;
  const { apiRequest } = await import("./sync-engine/request-layer");
  await apiRequest("notifications/reminders", {
    method: "POST",
    body: { endpoint, p256dh: keys.p256dh, auth: keys.auth, reminders: [] },
  });
}
