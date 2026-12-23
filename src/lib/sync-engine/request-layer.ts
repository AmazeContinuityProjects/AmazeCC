import { resolveApiRoute } from "../workerBase";

const DEFAULT_TIMEOUT_MS = 60000;
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  const timeoutController = new AbortController();
  const timeoutReason =
    typeof DOMException !== "undefined"
      ? new DOMException(`Request timed out after ${timeoutMs}ms`, "TimeoutError")
      : Object.assign(new Error(`Request timed out after ${timeoutMs}ms`), { name: "TimeoutError" });
  const timer = setTimeout(() => timeoutController.abort(timeoutReason), timeoutMs);
  const userSignal = options.signal as AbortSignal | undefined | null;
  if (userSignal?.aborted) {
    clearTimeout(timer);
    throw userSignal.reason ?? new DOMException("signal is aborted without reason", "AbortError");
  }
  let signal: AbortSignal = timeoutController.signal;
  if (userSignal) {
    if (typeof (AbortSignal as any).any === "function") {
      signal = (AbortSignal as any).any([userSignal, timeoutController.signal]);
    } else {
      const onAbort = () =>
        timeoutController.abort(
          userSignal.reason ?? new DOMException("signal is aborted without reason", "AbortError"),
        );
      userSignal.addEventListener("abort", onAbort, { once: true });
    }
  }
  try {
    return await fetch(url, { ...options, signal });
  } finally {
    clearTimeout(timer);
  }
}
import { resolveOperation, isFailoverStatus } from "../apis/registry";
import type { ApiAuth } from "../apis/types";
import { dpopProof } from "../dpop";
import { getValidAccessToken } from "../oauth2";
import { askToUseUnicc } from "../uniccPermission";
import { AuthError, TransientError, sleep, backoff, isAuthFailMessage } from "./errors";
import type { AuthDomain } from "./types";

export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

export interface RequestOpts {
  method?: "GET" | "POST";
  auth?: AuthDomain | "none";
  authFailDomain?: AuthDomain;
  signal?: AbortSignal;
  timeoutMs?: number;
  dedupeKey?: string;
  retry?: { max?: number; baseMs?: number };
  bypassDedupe?: boolean;
}

export interface AuthCreds {
  cookies?: string | string[];
  authorizedID?: string;
  csrf?: string;
  jsessionid?: string;
}

type AuthProvider = (domain: AuthDomain) => Promise<AuthCreds | null>;
let authProvider: AuthProvider | null = null;
export function setAuthProvider(p: AuthProvider): void {
  authProvider = p;
}

const inflight = new Map<string, Promise<unknown>>();
let activeAbortController: AbortController | null = null;
export function getActiveSignal(): AbortSignal | undefined {
  return activeAbortController?.signal;
}

export function cancelAllRequests(reason = "Sync cancelled"): void {
  inflight.clear();
  if (activeAbortController) {
    try {
      activeAbortController.abort(new DOMException(reason, "AbortError"));
    } catch {
      activeAbortController.abort();
    }
    activeAbortController = null;
  }
}

export function resetActiveSignal(): AbortSignal {
  if (activeAbortController && !activeAbortController.signal.aborted) {
    try {
      activeAbortController.abort(new DOMException("New session started", "AbortError"));
    } catch {
      activeAbortController.abort();
    }
  }
  activeAbortController = new AbortController();
  return activeAbortController.signal;
}

type ResolvedMount = {
  url: string;
  method: "GET" | "POST" | "PATCH";
  /** What the route itself asks for, when it says. */
  auth?: ApiAuth;
  /** Run by someone else: needs the student's permission before anything is sent. */
  thirdParty?: boolean;
};

/** Passwords (Moodle, VITOL) only ever go to our own servers, permission or not. */
function carriesPassword(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  return Object.entries(body).some(([key, value]) => /^pass(word)?$/i.test(key) && Boolean(value));
}

function waitWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason ?? new DOMException("Request cancelled", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason ?? new DOMException("Request cancelled", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}

async function withDedupe<T>(
  key: string | undefined,
  bypass: boolean | undefined,
  fn: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (!key || bypass) return fn();
  const existing = inflight.get(key);
  if (existing) return waitWithSignal(existing as Promise<T>, signal);
  const p = fn();
  inflight.set(key, p as Promise<unknown>);
  // Cleanup follows shared promise settlement, not caller abort. Handle both
  // outcomes: `p.finally()` would derive a promise that rejects unhandled
  // whenever the request fails (vitest flags that as an unhandled error).
  const cleanup = () => {
    if (inflight.get(key) === p) inflight.delete(key);
  };
  p.then(cleanup, cleanup);
  return waitWithSignal(p, signal);
}

async function attachAuthBody(auth: "vtop" | "eventhub" | "none", body: unknown): Promise<unknown> {
  if (auth !== "vtop" && auth !== "eventhub") return body;
  if (!authProvider) throw new TransientError("Auth provider not configured");
  const creds = await authProvider(auth);
  if (!creds) throw new AuthError("Not authenticated", auth);
  const merged: Record<string, unknown> = { ...((body as Record<string, unknown>) ?? {}) };
  if (auth === "vtop") {
    merged.cookies = creds.cookies;
    merged.authorizedID = creds.authorizedID;
    merged.csrf = creds.csrf;
  } else {
    merged.jsessionid = (creds as { jsessionid?: string }).jsessionid;
  }
  return merged;
}

async function readParsed(res: Response, parse: "json" | "raw" | "text" | "blob") {
  if (parse === "raw") return res;
  if (parse === "blob") return await res.blob();
  if (parse === "text") return await res.text();
  return await res.json().catch(() => ({}) as Record<string, unknown>);
}

function maybeThrowAuthFail(json: any, auth: "vtop" | "eventhub" | "amazeId" | "none", authFailDomain?: AuthDomain) {
  const failed = json && json.success === false;
  if (failed && isAuthFailMessage(json.message)) {
    const domain: AuthDomain = auth === "vtop" || auth === "eventhub" ? auth : (authFailDomain ?? "vtop");
    throw new AuthError(json.message || "Authentication failed", domain);
  }
}

/** Sign the request with the student's Amaze ID. Signed-out students send nothing. */
async function amazeIdHeaders(method: string, url: string): Promise<Record<string, string>> {
  const token = await getValidAccessToken().catch(() => null);
  if (!token) return {};
  // htu is the URI without query or fragment (RFC 9449), matching the API check.
  const htu = url.split(/[?#]/)[0];
  return { Authorization: `DPoP ${token}`, DPoP: await dpopProof(method, htu, token) };
}

async function runMountChain(opts: {
  mounts: ResolvedMount[];
  pathLabel: string;
  method: "GET" | "POST" | "PATCH";
  auth: "vtop" | "eventhub" | "amazeId" | "none";
  authFailDomain?: AuthDomain;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  retry?: { max?: number; baseMs?: number };
  parse?: "json" | "raw" | "text" | "blob";
  allowFailover?: boolean;
}): Promise<any> {
  let mounts = carriesPassword(opts.body) ? opts.mounts.filter((m) => !m.thirdParty) : opts.mounts;
  if (mounts.length === 0) throw new TransientError(`No API mount serves '${opts.pathLabel}'`, 0);
  const effectiveSignal = opts.signal ?? getActiveSignal();
  if (effectiveSignal?.aborted) throw effectiveSignal.reason ?? new DOMException("Request cancelled", "AbortError");
  const max = opts.retry?.max ?? 2;
  const base = opts.retry?.baseMs ?? 1000;
  const parse = opts.parse ?? "json";
  let lastErr: unknown;
  let mountIndex = 0;
  for (let attempt = 0; attempt <= max; attempt++) {
    let mount = mounts[Math.min(mountIndex, mounts.length - 1)];
    if (mount.thirdParty && !(await waitWithSignal(askToUseUnicc(), effectiveSignal))) {
      mounts = mounts.filter((m) => !m.thirdParty);
      if (mountIndex >= mounts.length) throw lastErr ?? new TransientError(`No API answered '${opts.pathLabel}'`, 0);
      mount = mounts[mountIndex];
    }
    try {
      const actualMethod = (mount.method || opts.method) as "GET" | "POST" | "PATCH";
      const headers: Record<string, string> = {
        ...(opts.headers || {}),
        // A proof fits one method and URL and works once, so each attempt needs its own.
        ...(opts.auth === "amazeId" || mount.auth === "amazeId" ? await amazeIdHeaders(actualMethod, mount.url) : {}),
      };
      let body: BodyInit | undefined;
      if ((actualMethod === "POST" || actualMethod === "PATCH") && opts.body !== undefined) {
        if (opts.body instanceof FormData) body = opts.body;
        else if (typeof opts.body === "string") {
          body = opts.body;
          headers["Content-Type"] = headers["Content-Type"] || "application/x-www-form-urlencoded";
        } else {
          const merged =
            opts.auth === "vtop" || opts.auth === "eventhub" ? await attachAuthBody(opts.auth, opts.body) : opts.body;
          body = JSON.stringify(merged ?? {});
          headers["Content-Type"] = headers["Content-Type"] || "application/json";
        }
      }
      const res = await fetchWithTimeout(
        mount.url,
        {
          method: actualMethod,
          headers,
          body: body && actualMethod !== "GET" ? body : undefined,
          signal: effectiveSignal,
        },
        opts.timeoutMs ?? 60000,
      );
      const parsed = await readParsed(res, parse);
      if (parse === "json") maybeThrowAuthFail(parsed, opts.auth, opts.authFailDomain);
      if (res.ok) return parsed;
      // D11: failover/retry transient 5xx for all parse modes (raw callers still get Response on ok).
      if (opts.allowFailover !== false && isFailoverStatus(res.status)) {
        throw new TransientError(`HTTP ${res.status}`, backoff(base, attempt));
      }
      if (parse === "raw") return parsed; // non-ok non-failover raw response: caller decides
      if (parse !== "json") throw new HttpError(res.status, `HTTP ${res.status}`, parsed);
      const json = parsed as any;
      throw new HttpError(res.status, json?.message || json?.error || `HTTP ${res.status}`, json);
    } catch (err) {
      lastErr = err;
      if (err instanceof AuthError || err instanceof HttpError) throw err;
      if (effectiveSignal?.aborted || (err instanceof Error && err.name === "AbortError" && effectiveSignal)) throw err;
      if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError") && !effectiveSignal) {
        const timeoutErr = new TransientError(
          `Request to ${opts.pathLabel} timed out after ${opts.timeoutMs ?? 60000}ms - please retry`,
          backoff(base, attempt),
        );
        if (opts.allowFailover !== false && mountIndex < mounts.length - 1) {
          mountIndex++;
          continue;
        }
        if (attempt < max) {
          await sleep(timeoutErr.retryAfterMs);
          continue;
        }
        throw timeoutErr;
      }
      if (opts.allowFailover !== false && mountIndex < mounts.length - 1) {
        mountIndex++;
        continue;
      }
      if (err instanceof TransientError) {
        if (attempt < max) {
          await sleep(err.retryAfterMs);
          continue;
        }
        throw err;
      }
      if (attempt < max) {
        await sleep(backoff(base, attempt));
        continue;
      }
      throw new TransientError(
        err instanceof Error ? `${err.name}: ${err.message}` : String(err),
        backoff(base, attempt),
      );
    }
  }
  throw lastErr;
}

export async function request(path: string, body?: unknown, opts: RequestOpts = {}): Promise<any> {
  const method = opts.method ?? "POST";
  const auth = opts.auth ?? "vtop";
  const mounts = resolveOperation(path, auth).map((r) => ({
    url: r.url,
    method: r.method,
    auth: r.route?.auth,
    thirdParty: r.mount?.id === "unicc",
  }));
  const dedupeKey = opts.dedupeKey ?? `${method}:${path}:${JSON.stringify(body ?? "")}`;
  const callerSignal = opts.signal ?? getActiveSignal();
  return withDedupe(
    dedupeKey,
    opts.bypassDedupe,
    () =>
      runMountChain({
        mounts,
        pathLabel: path,
        method,
        auth,
        authFailDomain: opts.authFailDomain,
        body,
        signal: opts.bypassDedupe ? callerSignal : getActiveSignal(),
        timeoutMs: opts.timeoutMs,
        retry: opts.retry,
        parse: "json",
        allowFailover: true,
      }),
    opts.bypassDedupe ? undefined : callerSignal,
  );
}

export interface ApiOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  query?: Record<string, string | number>;
  auth?: AuthDomain | "none" | "amazeId";
  parse?: "json" | "raw" | "text" | "blob";
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function mapAuth(auth: ApiOptions["auth"]): "vtop" | "eventhub" | "amazeId" | "none" {
  if (auth === "eventhub") return "eventhub";
  if (auth === "amazeId") return "amazeId";
  if (auth === "vtop") return "vtop";
  return "none";
}

function withQuery(url: string, query?: Record<string, string | number>) {
  if (!query || !Object.keys(query).length) return url;
  const qs = Object.entries(query)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return url + (url.includes("?") ? "&" : "?") + qs;
}

export async function apiRequest(path: string, opts: ApiOptions = {}): Promise<any> {
  const auth = mapAuth(opts.auth ?? "none");
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  const callerSignal = opts.signal ?? getActiveSignal();

  if (/^https?:\/\//.test(path)) {
    if (callerSignal?.aborted) throw callerSignal.reason ?? new DOMException("Request cancelled", "AbortError");
    const headers: Record<string, string> = { ...(opts.headers || {}) };
    let body: BodyInit | undefined;
    if ((method === "POST" || method === "PATCH") && opts.body !== undefined) {
      if (opts.body instanceof FormData) body = opts.body;
      else if (typeof opts.body === "string") {
        body = opts.body;
        headers["Content-Type"] = headers["Content-Type"] || "application/x-www-form-urlencoded";
      } else {
        const merged = auth === "vtop" || auth === "eventhub" ? await attachAuthBody(auth, opts.body) : opts.body;
        body = JSON.stringify(merged ?? {});
        headers["Content-Type"] = headers["Content-Type"] || "application/json";
      }
    }
    const res = await fetchWithTimeout(
      withQuery(path, opts.query),
      { method, headers, body, signal: callerSignal },
      opts.timeoutMs ?? 60000,
    );
    const parse = opts.parse ?? "json";
    const parsed = await readParsed(res, parse);
    if (parse === "json") maybeThrowAuthFail(parsed, auth);
    if (!res.ok) {
      if (isFailoverStatus(res.status)) throw new TransientError(`HTTP ${res.status}`, 0);
      if (parse === "raw") return parsed;
      if (parse !== "json") throw new HttpError(res.status, `HTTP ${res.status}`, parsed);
      const j: any = parsed;
      throw new HttpError(res.status, j?.message || j?.error || `HTTP ${res.status}`, j);
    }
    return parsed;
  }

  const clean = path.replace(/^\/+/, "").replace(/^api\//, "");
  const resolved = resolveOperation(clean, auth);
  const mounts = (
    resolved.length ? resolved : [{ url: resolveApiRoute(clean, auth), method: method as "GET" | "POST" }]
  ).map((r: any) => ({
    url: withQuery(r.url, opts.query),
    method: (r.route?.method ?? method) as "GET" | "POST" | "PATCH",
    auth: r.route?.auth as ApiAuth | undefined,
    thirdParty: r.mount?.id === "unicc",
  }));
  const dedupeKey = `${method}:${clean}:${JSON.stringify(opts.query ?? "")}:${JSON.stringify(opts.body ?? "")}:${auth}`;
  return withDedupe(
    dedupeKey,
    false,
    () =>
      runMountChain({
        mounts,
        pathLabel: clean,
        method,
        auth,
        body: opts.body,
        headers: opts.headers,
        signal: getActiveSignal(),
        timeoutMs: opts.timeoutMs,
        retry: { max: 1, baseMs: 1000 },
        parse: opts.parse ?? "json",
        allowFailover: true,
      }),
    callerSignal,
  );
}
