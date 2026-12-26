/**
 * App lock: ask for the device's fingerprint, face or PIN when the app opens.
 *
 * It uses a passkey made for this device. The check happens on the device; we
 * only get a yes, and no server is involved.
 *
 * Two strengths, depending on the device:
 *  - "sealed": the passkey also produces a secret (WebAuthn's PRF extension)
 *    that encrypts the credential vault. The saved logins can't be opened
 *    without the check, even by someone reading the browser's files.
 *  - "screen": the device can't do that, so the app is only covered by the lock
 *    screen. The student is told which one they have.
 *
 * It can't protect against bad code on our own site: once the app is unlocked,
 * the page can read what it needs to sign in.
 */
import { APP_LOCK_KEY, installCredentialVault, unlockVault } from "../credentialVault";

export type AppLockMode = "sealed" | "screen";
export type AppLockState = "off" | "locked" | "open";

interface Settings {
  v: 1;
  mode: AppLockMode;
  /** The passkey's id and the salt for its secret. Neither is secret. */
  id: string;
  salt: string;
}

/** Lock again when the app has been in the background this long. */
export const LOCK_AFTER_MS = 5 * 60 * 1000;

export class AppLockError extends Error {}
export const CANCELLED = "That didn't work. Try again when you're ready.";

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

function readSettings(): Settings | null {
  try {
    const s = JSON.parse(localStorage.getItem(APP_LOCK_KEY) ?? "null");
    return s?.v === 1 && s.id && s.salt && (s.mode === "sealed" || s.mode === "screen") ? s : null;
  } catch {
    return null;
  }
}

let unlocked = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

export function subscribeAppLock(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getAppLockState(): AppLockState {
  if (unlocked) return "open";
  return readSettings() ? "locked" : "off";
}

export function getAppLockMode(): AppLockMode | null {
  return readSettings()?.mode ?? null;
}

/** Whether this device has a fingerprint, face or PIN check the browser can use. */
export async function canUseAppLock(): Promise<boolean> {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

type PrfResult = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer | Uint8Array } } };

/** Turn the passkey's secret into a key that page code can use but not read. */
async function toKey(secret: ArrayBuffer | Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new Uint8Array(secret as ArrayBuffer), "HKDF", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode("amazecc app lock v1") },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

let asking: AbortController | null = null;

/** Show the device's check. Resolves with the lock's key, or null if this device can't make one. */
async function ask(id: string, salt: string): Promise<CryptoKey | null> {
  asking?.abort(); // The browser allows one check at a time.
  const mine = (asking = new AbortController());
  try {
    const found = (await navigator.credentials.get({
      signal: mine.signal,
      publicKey: {
        challenge: random(32),
        allowCredentials: [{ type: "public-key", id: fromB64(id), transports: ["internal"] }],
        userVerification: "required",
        timeout: 60_000,
        extensions: { prf: { eval: { first: fromB64(salt) } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    const data = (found?.response as AuthenticatorAssertionResponse | undefined)?.authenticatorData;
    // Bit 2 of the flags: the person was checked, not only a tap.
    if (!data || !(new Uint8Array(data)[32] & 4)) throw new AppLockError(CANCELLED);
    const secret = (found!.getClientExtensionResults() as PrfResult).prf?.results?.first;
    return secret ? await toKey(secret) : null;
  } catch (err) {
    throw err instanceof AppLockError ? err : new AppLockError(CANCELLED);
  } finally {
    if (asking === mine) asking = null;
  }
}

/** Turn the lock on. Needs a tap, because it opens the device's own window. */
export async function turnOnAppLock(): Promise<AppLockMode> {
  const vault = await installCredentialVault();
  const salt = toB64(random(32));
  let made: PublicKeyCredential | null;
  try {
    made = (await navigator.credentials.create({
      publicKey: {
        rp: { name: "AmazeCC" },
        user: { id: random(16), name: "AmazeCC app lock", displayName: "AmazeCC app lock" },
        challenge: random(32),
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        // "required" because Android only gives the secret for this kind of passkey.
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          residentKey: "required",
          userVerification: "required",
        },
        timeout: 60_000,
        extensions: { prf: { eval: { first: fromB64(salt) } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
  } catch {
    throw new AppLockError(CANCELLED);
  }
  if (!made) throw new AppLockError(CANCELLED);
  const id = toB64(made.rawId);
  const prf = (made.getClientExtensionResults() as PrfResult).prf;
  // Always do one real check first, so nobody is locked out by a passkey that
  // can be made but not used, or by a secret that comes out differently.
  const key = await ask(id, salt);
  const mode: AppLockMode = key && vault && prf?.enabled !== false ? "sealed" : "screen";
  const settings = JSON.stringify({ v: 1, mode, id, salt } satisfies Settings);
  if (mode === "sealed") await vault!.seal(key!, settings);
  else localStorage.setItem(APP_LOCK_KEY, settings);
  unlocked = true;
  changed();
  return mode;
}

export async function turnOffAppLock(): Promise<void> {
  const s = readSettings();
  if (!s) return;
  await ask(s.id, s.salt);
  const vault = await installCredentialVault();
  if (s.mode === "sealed" && vault) await vault.unseal();
  else localStorage.removeItem(APP_LOCK_KEY);
  unlocked = false;
  changed();
}

/** Open the app. Throws AppLockError if the check fails or is cancelled. */
export async function unlockApp(): Promise<void> {
  const s = readSettings();
  if (s) {
    const key = await ask(s.id, s.salt);
    if (s.mode === "sealed") {
      // Without the secret, going on would throw the saved logins away.
      if (!key) throw new AppLockError(CANCELLED);
      unlockVault(key);
      await installCredentialVault();
    }
  }
  unlocked = true;
  changed();
}

/** Ask again before something private, such as showing a password. True when the lock is off. */
export async function confirmItsYou(): Promise<boolean> {
  const s = readSettings();
  if (!s) return true;
  try {
    await ask(s.id, s.salt);
    return true;
  } catch {
    return false;
  }
}

/**
 * Lock again after a while in the background. It reloads the page, because
 * that is what removes the opened logins from memory.
 */
export function watchForAway(reload: () => void = () => window.location.reload()): () => void {
  let leftAt: number | null = document.visibilityState === "hidden" ? Date.now() : null;
  const check = () => {
    if (document.visibilityState === "hidden") {
      leftAt ??= Date.now();
      return;
    }
    const away = leftAt === null ? 0 : Date.now() - leftAt;
    leftAt = null;
    if (away < LOCK_AFTER_MS || !unlocked || !readSettings()) return;
    document.documentElement.classList.add("app-locked");
    reload();
  };
  // Another tab turned the lock on or off, so this one holds the wrong key.
  const onStorage = (e: StorageEvent) => {
    if (e.key === APP_LOCK_KEY && e.oldValue !== e.newValue) reload();
  };
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  window.addEventListener("storage", onStorage);
  return () => {
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("storage", onStorage);
  };
}

export function resetAppLockForTests(): void {
  unlocked = false;
  asking = null;
}
