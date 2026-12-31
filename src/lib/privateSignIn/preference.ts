/**
 * Whether the student chose Private sign-in.
 *
 * With it on, passwords are encrypted in this browser and only VIT can open
 * them: they never go to an AmazeCC server in a form it can read. The choice
 * lives on this device and is never switched off for the student, because
 * falling back quietly would send the password the ordinary way.
 */
export const PRIVATE_SIGNIN_KEY = "amazecc_private_signin";

/** Set in builds whose API server runs the relay (`VIT_RELAY=1`). */
const OFFERED = process.env.NEXT_PUBLIC_PRIVATE_SIGNIN === "1";

let thisSession = false;
const listeners = new Set<() => void>();

export function isPrivateSignIn(): boolean {
  try {
    return thisSession || localStorage.getItem(PRIVATE_SIGNIN_KEY) === "on";
  } catch {
    return thisSession;
  }
}

/** Show the choice. Always true once it is on, so it can be turned off again. */
export const isPrivateSignInOffered = (): boolean => OFFERED || isPrivateSignIn();

export function setPrivateSignIn(on: boolean): void {
  thisSession = on;
  try {
    if (on) localStorage.setItem(PRIVATE_SIGNIN_KEY, "on");
    else localStorage.removeItem(PRIVATE_SIGNIN_KEY);
  } catch {
    /* storage blocked: the choice still holds until the page closes */
  }
  listeners.forEach((listener) => listener());
}

/** `localStorage.clear()`, but a student who chose Private sign-in keeps it. */
export function clearStorageKeepingPrivateSignIn(): void {
  const on = isPrivateSignIn();
  localStorage.clear();
  if (on) setPrivateSignIn(true);
}

export function subscribePrivateSignIn(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
