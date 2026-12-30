/**
 * Asks the student before anything is sent to UniCC.
 *
 * UniCC is a separate project we trust. When no AmazeCC server answers it can
 * still load attendance, grades, Moodle and a few other pages, using the
 * student's VTOP session and Moodle login. The request layer asks here once,
 * remembers a yes, and skips UniCC without one.
 */
import { UNICC_API_URL } from "./unicc-fallback";

export const UNICC_PERMISSION_KEY = "amazecc_unicc_allowed";
export const UNICC_HOST = new URL(UNICC_API_URL).host;

/** After a no. */
const ASK_AGAIN_AFTER_MS = 10 * 60_000;
/** Nobody is looking: stop holding up the sync. */
const GIVE_UP_AFTER_MS = 90_000;

let allowedThisSession = false;
let askAgainAt = 0;
let question: { promise: Promise<boolean>; settle: (allowed: boolean) => void } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function savedPermission(): boolean {
  try {
    return localStorage.getItem(UNICC_PERMISSION_KEY) === "yes";
  } catch {
    return false;
  }
}

export const isUniccAllowed = (): boolean => allowedThisSession || savedPermission();

export const isUniccQuestionOpen = (): boolean => question !== null;

export function subscribeUniccPermission(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Resolves to whether UniCC may be used. Requests that fail together share one question. */
export function askToUseUnicc(): Promise<boolean> {
  if (isUniccAllowed()) return Promise.resolve(true);
  if (question) return question.promise;
  // With no screen up to ask on, the answer is no.
  if (listeners.size === 0 || Date.now() < askAgainAt) return Promise.resolve(false);

  let settle!: (allowed: boolean) => void;
  const promise = new Promise<boolean>((resolve) => (settle = resolve));
  const timer = setTimeout(() => close(false), GIVE_UP_AFTER_MS);
  question = {
    promise,
    settle: (allowed) => {
      clearTimeout(timer);
      settle(allowed);
    },
  };
  notify();
  return promise;
}

function close(allowed: boolean): void {
  const open = question;
  question = null;
  open?.settle(allowed);
  notify();
}

export function answerUnicc(allowed: boolean): void {
  allowedThisSession = allowed;
  askAgainAt = allowed ? 0 : Date.now() + ASK_AGAIN_AFTER_MS;
  if (allowed) {
    try {
      localStorage.setItem(UNICC_PERMISSION_KEY, "yes");
    } catch {
      /* storage blocked: the yes still holds for this session */
    }
  }
  close(allowed);
}

/** Take back a yes. The student is asked again next time UniCC would be needed. */
export function withdrawUniccPermission(): void {
  allowedThisSession = false;
  askAgainAt = 0;
  try {
    localStorage.removeItem(UNICC_PERMISSION_KEY);
  } catch {
    /* nothing saved */
  }
  close(false);
}
