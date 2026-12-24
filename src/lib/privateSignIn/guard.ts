/**
 * The last check before a request leaves for an API server.
 *
 * Every API call passes through here, so with Private sign-in on no page can
 * send a password by mistake: it is removed when the request has a session to
 * use instead, and the request is stopped when it doesn't.
 */
import { isPrivateSignIn } from "./preference";

const PASSWORD_FIELDS = ["password", "pass", "passwd", "pwd"];
/** Temporary sessions that do a password's job. */
const SESSION_FIELDS = ["jsessionid", "moodleSession"];

export class PrivateSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrivateSignInError";
  }
}

export const PASSWORD_BLOCKED_MESSAGE =
  "Private sign-in is on, so your password was not sent. Turn it off to use this feature.";

function fieldNames(body: unknown): string[] {
  if (typeof body === "string") {
    try {
      const parsed: unknown = JSON.parse(body);
      if (parsed && typeof parsed === "object") return Object.keys(parsed);
    } catch {
      /* a form, not JSON */
    }
    return [...new URLSearchParams(body).keys()];
  }
  if (body instanceof FormData || body instanceof URLSearchParams) return [...body.keys()];
  return body && typeof body === "object" ? Object.keys(body) : [];
}

const holdsPassword = (body: unknown) => fieldNames(body).some((name) => PASSWORD_FIELDS.includes(name.toLowerCase()));

/** The body to send, without a password. Throws when only a password would do. */
export function keepPasswordHere<T>(path: string, body: T): T {
  if (!isPrivateSignIn()) return body;
  let safe: unknown = body;
  // This page lists passwords for other college accounts; the browser reads it itself.
  if (path === "whoami" && body && typeof body === "object") safe = { ...body, skipCredentials: true };
  if (!holdsPassword(safe)) return safe as T;

  const plain = safe && typeof safe === "object" && Object.getPrototypeOf(safe) === Object.prototype;
  if (plain && SESSION_FIELDS.some((field) => (safe as Record<string, unknown>)[field])) {
    const drop = [...PASSWORD_FIELDS, "username"];
    return Object.fromEntries(Object.entries(safe as object).filter(([k]) => !drop.includes(k.toLowerCase()))) as T;
  }
  throw new PrivateSignInError(PASSWORD_BLOCKED_MESSAGE);
}

/** Moodle sessions made privately aren't handed to other projects either. */
export const staysWithAmazeCC = (body: unknown): boolean =>
  isPrivateSignIn() && fieldNames(body).includes("moodleSession");
