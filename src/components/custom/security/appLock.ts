export const APP_LOCK_PIN_KEY = "amazecc.appLock.pinHash.v1";
export const APP_LOCK_LOCKED_KEY = "amazecc.appLock.locked.v1";

function hashPin(pin: string): string {
  // Local-only UI lock (not a security boundary). Simple deterministic hash.
  let h = 5381;
  for (let i = 0; i < pin.length; i++) h = ((h << 5) + h) ^ pin.charCodeAt(i);
  return `h${(h >>> 0).toString(16)}`;
}

export function getStoredPinHash(): string | null {
  try {
    return localStorage.getItem(APP_LOCK_PIN_KEY);
  } catch {
    return null;
  }
}

export function setPin(pin: string): void {
  try {
    localStorage.setItem(APP_LOCK_PIN_KEY, hashPin(pin));
    localStorage.setItem(APP_LOCK_LOCKED_KEY, "0");
  } catch {
    /* ignore */
  }
}

export function clearPin(): void {
  try {
    localStorage.removeItem(APP_LOCK_PIN_KEY);
    localStorage.removeItem(APP_LOCK_LOCKED_KEY);
  } catch {
    /* ignore */
  }
}

export function hasPin(): boolean {
  return !!getStoredPinHash();
}

export function isLocked(): boolean {
  try {
    if (!hasPin()) return false;
    return localStorage.getItem(APP_LOCK_LOCKED_KEY) === "1";
  } catch {
    return false;
  }
}

export function lockNow(): void {
  try {
    if (hasPin()) localStorage.setItem(APP_LOCK_LOCKED_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function unlock(pin: string): boolean {
  const stored = getStoredPinHash();
  if (!stored) return true;
  if (hashPin(pin) !== stored) return false;
  try {
    localStorage.setItem(APP_LOCK_LOCKED_KEY, "0");
  } catch {
    /* ignore */
  }
  return true;
}
