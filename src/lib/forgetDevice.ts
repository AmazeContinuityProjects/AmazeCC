import { PROFILE_KEY, PROFILE_LOGINS_KEY, splitProfileLogins } from "./credentialVault";
import { KEYS } from "./storage";
import { ANALYTICS_CODE_KEY } from "./posthogPrivacy";
import { UNICC_PERMISSION_KEY } from "./uniccPermission";

/**
 * Fired on `window` after a sign-out that did not come through `Main`'s own
 * logout path, so the home entry controller can return to the landing page.
 */
export const SIGNED_OUT_EVENT = "amazecc:signed-out";

/**
 * Every localStorage key that holds a login, a password or a session token.
 *
 * "Forget my logins" removes exactly these and nothing else, so a student can
 * sign out on a shared or borrowed device without losing what they built
 * locally: tasks, saved FFCS plans, friends, settings and theme. The normal
 * sign-out still clears everything.
 *
 * When a new credential is stored anywhere in the app, add its key here.
 */
export const CREDENTIAL_KEYS: readonly string[] = [
  KEYS.IDS,
  KEYS.USERNAME,
  KEYS.PASSWORD,
  KEYS.MOODLE_USERNAME,
  KEYS.MOODLE_PASSWORD,
  KEYS.KOHA_CARD,
  KEYS.KOHA_PASSWORD,
  KEYS.VITOL_USERNAME,
  KEYS.VITOL_PASSWORD,
  KEYS.EVENT_HUB_SESSION,
  // Other college logins VTOP lists, on their own and inside the saved profile.
  "cache_credentials",
  PROFILE_LOGINS_KEY,
  KEYS.CABSHARE_USER,
  KEYS.DEMO_MODE,
  // The next student on this device gets to answer for themselves.
  UNICC_PERMISSION_KEY,
  ANALYTICS_CODE_KEY,
];

/**
 * Remove stored logins and session tokens. Returns the keys that were present,
 * so callers (and tests) can see what was actually forgotten.
 */
export function forgetStoredCredentials(
  store: Pick<Storage, "getItem" | "setItem" | "removeItem"> = localStorage,
): string[] {
  const removed: string[] = [];
  try {
    const { rest, logins } = splitProfileLogins(store.getItem(PROFILE_KEY) ?? "");
    if (logins) {
      store.setItem(PROFILE_KEY, rest);
      removed.push(PROFILE_LOGINS_KEY);
    }
  } catch {
    /* storage blocked: nothing to remove */
  }
  for (const key of CREDENTIAL_KEYS) {
    try {
      if (store.getItem(key) !== null) {
        store.removeItem(key);
        removed.push(key);
      }
    } catch {
      /* storage blocked: nothing to remove */
    }
  }
  return removed;
}
