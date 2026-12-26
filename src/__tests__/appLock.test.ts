import { installLocalStorage } from "./helpers/localStorage";
installLocalStorage();
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetCredentialVaultForTests,
  APP_LOCK_KEY,
  installCredentialVault,
  VAULT_KEY,
  type KeyStore,
  type VaultHandle,
} from "../lib/credentialVault";
import {
  confirmItsYou,
  getAppLockMode,
  getAppLockState,
  LOCK_AFTER_MS,
  resetAppLockForTests,
  turnOffAppLock,
  turnOnAppLock,
  unlockApp,
  watchForAway,
} from "../lib/appLock";
import { createLocalBackup } from "../lib/localBackup";
import { memoryScanStore } from "../lib/scanner/store";

const IDS = JSON.stringify({ VtopUsername: "24BCE0001", VtopPassword: "s3cret-pass" });
const WHOAMI = JSON.stringify({ credentials: [{ account: "Library", password: "linked-pass" }] });
const onDisk = (k: string): string | null => Object.getOwnPropertyDescriptor(localStorage, k)?.value ?? null;
const disk = () =>
  Object.keys(localStorage)
    .map((k) => `${k}=${onDisk(k)}`)
    .join("\n");

/** A pretend phone: one passkey whose secret depends on the salt. */
const phone = { hasSecret: true, person: true, checked: true, asked: 0 };
async function secretFor(salt: BufferSource) {
  return webcrypto.subtle.digest("SHA-256", new Uint8Array([...new Uint8Array(salt as ArrayBuffer), 7]));
}
async function answer(options: any, made: boolean) {
  phone.asked++;
  if (!phone.person) throw new DOMException("no", "NotAllowedError");
  const salt = options.publicKey.extensions.prf.eval.first;
  const authenticatorData = new Uint8Array(37);
  authenticatorData[32] = phone.checked ? 5 : 1;
  const results = phone.hasSecret && !made ? { first: await secretFor(salt) } : undefined;
  return {
    rawId: new Uint8Array([1, 2, 3]).buffer,
    response: { authenticatorData: authenticatorData.buffer },
    getClientExtensionResults: () => ({ prf: { enabled: phone.hasSecret, results } }),
  };
}

let deviceKey: CryptoKey | null;
const keyStore: KeyStore = {
  get: async () => deviceKey,
  put: async (k) => {
    deviceKey = k;
  },
};
let handle: VaultHandle | null = null;

/** Close and open the app: memory is gone, storage stays. */
function reopen() {
  handle?.uninstall();
  handle = null;
  __resetCredentialVaultForTests();
  resetAppLockForTests();
  const opened = installCredentialVault({
    storage: localStorage,
    keyStore,
    subtle: webcrypto.subtle as unknown as SubtleCrypto,
  });
  void opened.then((h) => (handle = h));
  return opened;
}

beforeEach(async () => {
  Object.assign(phone, { hasSecret: true, person: true, checked: true, asked: 0 });
  vi.stubGlobal("crypto", webcrypto);
  Object.defineProperty(navigator, "credentials", {
    configurable: true,
    value: { create: (o: any) => answer(o, true), get: (o: any) => answer(o, false) },
  });
  deviceKey = null;
  localStorage.clear();
  localStorage.setItem("IDs", IDS);
  localStorage.setItem("cache_whoami", WHOAMI);
  localStorage.setItem("vtopSession", "session-cookie");
  await (await reopen())!.flush();
});
afterEach(() => {
  handle?.uninstall();
  handle = null;
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("App lock", () => {
  it("seals the logins so nothing opens without the check", async () => {
    expect(getAppLockState()).toBe("off");
    expect(await turnOnAppLock()).toBe("sealed");
    expect(getAppLockState()).toBe("open");
    expect(localStorage.getItem("cache_whoami")).toBe(WHOAMI);
    for (const secret of ["s3cret-pass", "linked-pass", "session-cookie"]) expect(disk()).not.toContain(secret);

    let opened = false;
    void reopen().then(() => (opened = true));
    await new Promise((r) => setTimeout(r, 20));
    expect(getAppLockState()).toBe("locked");
    expect(opened).toBe(false);
    expect(localStorage.getItem("IDs")).toBeNull();

    // The device key alone can't open it either.
    const blob = JSON.parse(onDisk(VAULT_KEY)!);
    const b = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    await expect(
      webcrypto.subtle.decrypt({ name: "AES-GCM", iv: b(blob.iv) }, deviceKey as any, b(blob.ct)),
    ).rejects.toThrow();

    await unlockApp();
    expect(getAppLockState()).toBe("open");
    expect(localStorage.getItem("IDs")).toBe(IDS);
    expect(localStorage.getItem("cache_whoami")).toBe(WHOAMI);
    expect(localStorage.getItem("vtopSession")).toBe("session-cookie");
  });

  it("stays locked, and keeps the logins, when the check fails", async () => {
    await turnOnAppLock();
    void reopen();
    phone.person = false;
    await expect(unlockApp()).rejects.toThrow();
    phone.person = true;
    phone.checked = false; // a tap without fingerprint, face or PIN
    await expect(unlockApp()).rejects.toThrow();
    phone.checked = true;
    phone.hasSecret = false;
    await expect(unlockApp()).rejects.toThrow();
    expect(getAppLockState()).toBe("locked");
    phone.hasSecret = true;
    await unlockApp();
    expect(localStorage.getItem("IDs")).toBe(IDS);
  });

  it("changes nothing when setting it up is cancelled", async () => {
    phone.person = false;
    await expect(turnOnAppLock()).rejects.toThrow();
    expect(getAppLockMode()).toBeNull();
    await reopen();
    expect(localStorage.getItem("IDs")).toBe(IDS);
  });

  it("turns off only after a check, and the app opens freely again", async () => {
    await turnOnAppLock();
    phone.person = false;
    await expect(turnOffAppLock()).rejects.toThrow();
    expect(getAppLockMode()).toBe("sealed");
    phone.person = true;
    await turnOffAppLock();
    expect(onDisk(APP_LOCK_KEY)).toBeNull();
    await reopen();
    expect(getAppLockState()).toBe("off");
    expect(localStorage.getItem("IDs")).toBe(IDS);
    // The profile is ordinary storage again, but its logins stay encrypted.
    expect(localStorage.getItem("cache_whoami")).toBe(WHOAMI);
    expect(onDisk("cache_whoami")).toBe("{}");
  });

  it("is a lock screen only where the device gives no secret", async () => {
    phone.hasSecret = false;
    expect(await turnOnAppLock()).toBe("screen");
    await reopen();
    expect(getAppLockState()).toBe("locked");
    await unlockApp();
    expect(localStorage.getItem("IDs")).toBe(IDS);
  });

  it("goes when the student signs out, and the next login still opens", async () => {
    await turnOnAppLock();
    localStorage.clear();
    localStorage.setItem("IDs", IDS);
    await handle!.flush();
    await reopen();
    expect(getAppLockState()).toBe("off");
    expect(localStorage.getItem("IDs")).toBe(IDS);
  });

  it("survives the app closing halfway through being turned on", async () => {
    const before = onDisk(VAULT_KEY)!;
    await turnOnAppLock();
    localStorage.setItem(VAULT_KEY, before);
    void reopen();
    await unlockApp();
    expect(localStorage.getItem("IDs")).toBe(IDS);
  });

  it("asks before showing a password", async () => {
    expect(await confirmItsYou()).toBe(true);
    expect(phone.asked).toBe(0);
    await turnOnAppLock();
    expect(await confirmItsYou()).toBe(true);
    phone.person = false;
    expect(await confirmItsYou()).toBe(false);
  });

  it("locks again after five minutes away, not before", async () => {
    await turnOnAppLock();
    vi.useFakeTimers();
    let visible = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visible as DocumentVisibilityState);
    const reload = vi.fn();
    const stop = watchForAway(reload);
    const away = (ms: number) => {
      visible = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(ms);
      visible = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
    };
    away(LOCK_AFTER_MS - 1000);
    expect(reload).not.toHaveBeenCalled();
    away(LOCK_AFTER_MS);
    expect(reload).toHaveBeenCalledOnce();
    stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.documentElement.classList.remove("app-locked");
  });

  it("stays out of backup files", async () => {
    await turnOnAppLock();
    const backup = JSON.stringify(await createLocalBackup(localStorage, memoryScanStore()));
    for (const s of [APP_LOCK_KEY, VAULT_KEY, "s3cret-pass", "linked-pass"]) expect(backup).not.toContain(s);
  });
});
