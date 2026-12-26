/**
 * Credential vault: keeps stored passwords encrypted at rest.
 *
 * WHY
 * The app stores VTOP, Moodle, library and VITOL passwords so it can sign in
 * again without asking. They used to sit in localStorage as plain text, where
 * anything that can read the browser profile (a storage export, a disk image,
 * the profile files on a shared PC, DevTools) sees them.
 *
 * HOW
 * - A random AES-256-GCM key is generated once and kept in IndexedDB as a
 *   *non-extractable* CryptoKey: page script can use it but can never read
 *   its bytes, and it is not in localStorage next to the ciphertext.
 * - The sensitive keys (SENSITIVE_KEYS) live together in one encrypted blob
 *   under VAULT_KEY. At startup the blob is decrypted into memory.
 * - About forty call sites read and write these keys synchronously, many with
 *   `localStorage.getItem("IDs")` directly. Rather than make all of them async,
 *   the vault patches `Storage.prototype` for *the localStorage object and
 *   these keys only*: reads come from memory, writes update memory and
 *   re-encrypt the blob in the background. Every other key is untouched.
 * - Plain-text values found at startup are moved into the vault and deleted.
 *
 * - The saved VTOP profile (PROFILE_KEY) is split: the other college logins in it
 *   go into the vault, the rest stays readable, and reads join them again.
 *
 * LIMITS (be honest about them)
 * - This does not stop XSS. Script running in the page can call getItem and
 *   get the password, exactly as before. The Content-Security-Policy is the
 *   defence there.
 * - If IndexedDB or WebCrypto is unavailable (very old browsers, some private
 *   modes, insecure origins) the vault stays off and storage behaves as it
 *   always did, so nobody is locked out.
 * - If the IndexedDB key is lost while localStorage survives (site data
 *   partly cleared), the blob cannot be decrypted. It is dropped and the
 *   student signs in again.
 * - Reads before the vault opens see no credentials. It opens from
 *   instrumentation-client.ts before React hydrates and then fires a
 *   `storage` event, which the home entry controller already listens to.
 *
 * APP LOCK (lib/appLock)
 * - With App lock "sealed", the blob is encrypted with a key that only comes
 *   from the device's fingerprint, face or PIN check, so nothing here can open
 *   it before that. The vault then also holds LOCKED_ONLY_KEYS.
 */

export const VAULT_KEY = "cred_vault_v1";
/** Non-secret flag read by the early session script in app/layout.tsx. */
export const SESSION_MARKER_KEY = "cred_vault_session";
export const VAULT_READY_EVENT = "amazecc:vault-ready";

export const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  "IDs",
  "password",
  "moodle_password",
  "koha_password",
  "vitol_password",
  "eventHubSession",
  "cache_credentials",
  "whoami_logins",
]);

/** The saved VTOP profile. It also lists the student's other college logins, passwords included. */
export const PROFILE_KEY = "cache_whoami";
/** Where the vault keeps those logins; the rest of the profile stays in ordinary storage. */
export const PROFILE_LOGINS_KEY = "whoami_logins";

/** Takes the logins out of a saved profile. `logins` is null when there are none. */
export function splitProfileLogins(profile: string): { rest: string; logins: string | null } {
  try {
    const { credentials, ...rest } = JSON.parse(profile);
    if (Array.isArray(credentials) && credentials.length > 0)
      return { rest: JSON.stringify(rest), logins: JSON.stringify(credentials) };
  } catch {
    /* not a profile: leave it alone */
  }
  return { rest: profile, logins: null };
}

function joinProfileLogins(rest: string | null, logins: string | undefined): string | null {
  if (!rest || !logins) return rest;
  try {
    const profile = JSON.parse(rest);
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) return rest;
    return JSON.stringify({ ...profile, credentials: JSON.parse(logins) });
  } catch {
    return rest;
  }
}

/** App lock's settings. `mode: "sealed"` means the blob needs the lock's key. */
export const APP_LOCK_KEY = "app_lock_v1";

/**
 * Kept in the vault only while App lock seals it. Without the lock they are
 * read before the vault opens, so they stay in ordinary storage.
 */
export const LOCKED_ONLY_KEYS: readonly string[] = ["cache_whoami", "vtopSession"];

function isSealed(raw: Pick<Storage, "getItem">): boolean {
  try {
    const s = JSON.parse(raw.getItem(APP_LOCK_KEY) ?? "null");
    return Boolean(s?.mode === "sealed" && s.id && s.salt);
  } catch {
    return false;
  }
}

let giveLockKey: (key: CryptoKey) => void;
let lockKeyGiven = new Promise<CryptoKey>((resolve) => (giveLockKey = resolve));

/** App lock hands over its key here once the student has unlocked. */
export function unlockVault(key: CryptoKey): void {
  giveLockKey(key);
}

export interface KeyStore {
  get(): Promise<CryptoKey | null>;
  put(key: CryptoKey): Promise<void>;
}

/** The AES key, stored as a non-extractable CryptoKey in IndexedDB. */
export function indexedDbKeyStore(dbName = "amazecc-vault", store = "keys", id = "cred-v1"): KeyStore {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  const run = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) =>
    open().then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const tx = db.transaction(store, mode);
          const req = fn(tx.objectStore(store));
          tx.oncomplete = () => {
            db.close();
            resolve(req.result);
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        }),
    );
  return {
    get: () => run<CryptoKey | undefined>("readonly", (s) => s.get(id)).then((k) => k ?? null),
    put: (key) => run("readwrite", (s) => s.put(key, id)).then(() => undefined),
  };
}

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encryptJson(subtle: SubtleCrypto, key: CryptoKey, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, data));
  return JSON.stringify({ v: 1, iv: toB64(iv), ct: toB64(ct) });
}

export async function decryptJson<T>(subtle: SubtleCrypto, key: CryptoKey, blob: string): Promise<T> {
  const { iv, ct } = JSON.parse(blob) as { iv: string; ct: string };
  const plain = await subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ct));
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

/** True when the cached credentials are enough to sign in to VTOP. */
function hasVtopSession(cache: Map<string, string>, raw: Pick<Storage, "getItem">): boolean {
  try {
    const ids = JSON.parse(cache.get("IDs") ?? "null");
    if (ids?.VtopUsername && ids?.VtopPassword) return true;
  } catch {
    /* unreadable IDs: fall through */
  }
  return Boolean(raw.getItem("username") && cache.get("password"));
}

export interface VaultOptions {
  storage?: Storage;
  keyStore?: KeyStore;
  subtle?: SubtleCrypto;
}

export interface VaultHandle {
  /** Resolves once pending writes are encrypted and saved (for tests). */
  flush(): Promise<void>;
  /** Encrypt with App lock's key from now on. `settings` is saved under APP_LOCK_KEY. */
  seal(key: CryptoKey, settings: string): Promise<void>;
  /** Back to this device's own key, and remove App lock's settings. */
  unseal(): Promise<void>;
  /** Remove the Storage.prototype patch (for tests). */
  uninstall(): void;
}

let installed: Promise<VaultHandle | null> | null = null;

/**
 * Open the vault and start serving sensitive keys from it. Resolves to null
 * (and leaves storage untouched) when encryption is not available.
 * Safe to call more than once; later calls return the first result.
 */
export function installCredentialVault(opts: VaultOptions = {}): Promise<VaultHandle | null> {
  installed ??= openVault(opts).catch((err) => {
    console.warn("[vault] disabled:", err instanceof Error ? err.message : err);
    return null;
  });
  return installed;
}

/** Test hook: forget the memoised install. */
export function __resetCredentialVaultForTests(): void {
  installed = null;
  lockKeyGiven = new Promise<CryptoKey>((resolve) => (giveLockKey = resolve));
}

async function openVault(opts: VaultOptions): Promise<VaultHandle | null> {
  if (typeof window === "undefined" && !opts.storage) return null;
  const target = opts.storage ?? window.localStorage;
  const subtle = opts.subtle ?? globalThis.crypto?.subtle;
  if (!subtle) throw new Error("WebCrypto unavailable");
  const keyStore = opts.keyStore ?? (typeof indexedDB !== "undefined" ? indexedDbKeyStore() : null);
  if (!keyStore) throw new Error("IndexedDB unavailable");

  const proto = Object.getPrototypeOf(target) as Storage;
  const orig = {
    getItem: proto.getItem,
    setItem: proto.setItem,
    removeItem: proto.removeItem,
    clear: proto.clear,
  };
  const raw = {
    getItem: (k: string) => orig.getItem.call(target, k),
    setItem: (k: string, v: string) => orig.setItem.call(target, k, v),
    removeItem: (k: string) => orig.removeItem.call(target, k),
  };

  let key = await keyStore.get();
  if (!key) {
    key = await subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await keyStore.put(key);
  }

  // Nothing below runs until the student unlocks. The app isn't shown before then.
  let lockKey = isSealed(raw) ? await lockKeyGiven : null;
  const isVaulted = (k: string) => SENSITIVE_KEYS.has(k) || (lockKey !== null && LOCKED_ONLY_KEYS.includes(k));

  const cache = new Map<string, string>();
  const blob = raw.getItem(VAULT_KEY);
  if (blob) {
    try {
      // The device key still fits if the app closed while the lock was being turned on or off.
      const entries = lockKey
        ? await decryptJson<Record<string, string>>(subtle, lockKey, blob).catch(() =>
            decryptJson<Record<string, string>>(subtle, key!, blob),
          )
        : await decryptJson<Record<string, string>>(subtle, key, blob);
      for (const [k, v] of Object.entries(entries)) if (isVaulted(k)) cache.set(k, v);
    } catch {
      // Wrong or lost key: the ciphertext is useless, so drop it. The student
      // signs in again; nothing else is affected.
      raw.removeItem(VAULT_KEY);
    }
  }

  // ---- From here to the patch install everything is synchronous, so no other
  // ---- code can write a plain-text credential in between.
  const takeIn = (keys: Iterable<string>) => {
    let moved = false;
    for (const k of keys) {
      const plain = raw.getItem(k);
      if (plain === null) continue;
      if (!cache.has(k)) cache.set(k, plain);
      raw.removeItem(k);
      moved = true;
    }
    return moved;
  };
  const migrated = takeIn(lockKey ? [...SENSITIVE_KEYS, ...LOCKED_ONLY_KEYS] : SENSITIVE_KEYS);

  const profile = splitProfileLogins(
    (isVaulted(PROFILE_KEY) ? cache.get(PROFILE_KEY) : raw.getItem(PROFILE_KEY)) ?? "",
  );
  if (profile.logins) {
    cache.set(PROFILE_LOGINS_KEY, profile.logins);
    if (isVaulted(PROFILE_KEY)) cache.set(PROFILE_KEY, profile.rest);
    else raw.setItem(PROFILE_KEY, profile.rest);
  }

  let chain: Promise<void> = Promise.resolve();
  const persist = () => {
    const snapshot = Object.fromEntries(cache);
    const using = lockKey ?? key!;
    const marker = hasVtopSession(cache, raw);
    if (marker) raw.setItem(SESSION_MARKER_KEY, "1");
    else raw.removeItem(SESSION_MARKER_KEY);
    chain = chain
      .then(async () => {
        if (cache.size === 0) raw.removeItem(VAULT_KEY);
        else raw.setItem(VAULT_KEY, await encryptJson(subtle, using, snapshot));
      })
      .catch((err) => console.error("[vault] could not save credentials:", err));
  };

  const isTarget = (s: Storage) => s === target;
  proto.getItem = function (this: Storage, k: string) {
    if (!isTarget(this)) return orig.getItem.call(this, k);
    const value = isVaulted(k) ? (cache.get(k) ?? null) : raw.getItem(k);
    return k === PROFILE_KEY ? joinProfileLogins(value, cache.get(PROFILE_LOGINS_KEY)) : value;
  };
  proto.setItem = function (this: Storage, k: string, v: string) {
    if (isTarget(this) && k === PROFILE_KEY) {
      const { rest, logins } = splitProfileLogins(String(v));
      v = rest;
      if (logins) cache.set(PROFILE_LOGINS_KEY, logins);
      if (logins || cache.delete(PROFILE_LOGINS_KEY)) persist();
    }
    if (isTarget(this) && isVaulted(k)) {
      cache.set(k, String(v));
      persist();
      return;
    }
    orig.setItem.call(this, k, v);
  };
  proto.removeItem = function (this: Storage, k: string) {
    if (isTarget(this) && k === PROFILE_KEY && cache.delete(PROFILE_LOGINS_KEY)) persist();
    if (isTarget(this) && isVaulted(k)) {
      if (cache.delete(k)) persist();
      return;
    }
    orig.removeItem.call(this, k);
  };
  proto.clear = function (this: Storage) {
    if (isTarget(this)) {
      cache.clear();
      lockKey = null; // App lock's settings go too, so its key must not be used again.
    }
    orig.clear.call(this);
  };

  if (migrated || profile.logins || blob) persist();

  // Another tab re-encrypted the vault: pick up its credentials.
  const onStorage = (e: StorageEvent) => {
    if (e.storageArea !== target || e.key !== VAULT_KEY) return;
    if (!e.newValue) {
      cache.clear();
      return;
    }
    decryptJson<Record<string, string>>(subtle, lockKey ?? key!, e.newValue)
      .then((entries) => {
        cache.clear();
        for (const [k, v] of Object.entries(entries)) if (isVaulted(k)) cache.set(k, v);
      })
      .catch(() => {});
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    // Let anything that read storage before the vault opened read it again.
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event(VAULT_READY_EVENT));
  }

  return {
    flush: () => chain,
    seal: (newKey, settings) => {
      // Settings first: if the app closes now, opening falls back to the device key.
      raw.setItem(APP_LOCK_KEY, settings);
      lockKey = newKey;
      takeIn(LOCKED_ONLY_KEYS);
      persist();
      return chain;
    },
    unseal: async () => {
      lockKey = null;
      for (const k of LOCKED_ONLY_KEYS) {
        const value = cache.get(k);
        if (value !== undefined) raw.setItem(k, value);
        cache.delete(k);
      }
      persist();
      await chain;
      raw.removeItem(APP_LOCK_KEY);
    },
    uninstall: () => {
      Object.assign(proto, orig);
      if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
    },
  };
}
