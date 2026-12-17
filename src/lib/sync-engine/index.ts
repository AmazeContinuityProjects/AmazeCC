import { credentialManager } from "./credential-manager";
import { progressBus } from "./progress-bus";
import { makeCtx, getOp } from "./operation-registry";
import { resolveMode, loadCustomModes, foregroundSteps, backgroundSteps, type SyncMode } from "./sync-modes";
import { toEngineError } from "./errors";
import { storage } from "../storage";
import { clearSyncFailure, recordSyncFailure, recordSyncTime } from "../syncTimes";
import { setVtopState } from "../vtopStatus";
import type { Ids, VtopCreds, ProgressEvent } from "./types";

import { getSyncTimes } from "../syncTimes";
import { apiRequest, cancelAllRequests, resetActiveSignal } from "./request-layer";

export { apiRequest as api, cancelAllRequests, resetActiveSignal } from "./request-layer";

export type { SyncMode, SyncModeStep } from "./sync-modes";
export { BUILT_IN_MODES, listModes, loadCustomModes, estimateModeCost } from "./sync-modes";

export interface SyncAllOptions {
  semesterId: string;
  calendarType?: string;
  isHosteller?: boolean;
  settings?: Record<string, unknown>;
  demoMode?: boolean;
}

export interface SyncModeOptions {
  semesterId?: string;
  calendarType?: string;
  isHosteller?: boolean;
  settings?: Record<string, unknown>;
  demoMode?: boolean;
  /** Run every step regardless of its cadence window. */
  force?: boolean;
  /** Force just these steps past the cadence gate; everything else stays gated. */
  forceOps?: string[];
  /** When false, background steps are fired without awaiting (legacy sweep). */
  awaitBackground?: boolean;
  signal?: AbortSignal;
}

export interface SyncModeResults {
  op: string;
  value: unknown;
  /** True when the step's cadence window was still fresh — skipped, not run. */
  skipped?: boolean;
}

export interface SyncModeResult {
  mode: SyncMode;
  /** Per-op results for foreground steps, in order. */
  results: SyncModeResults[];
  /** Ops that failed but did not abort the run. */
  errors: { op: string; message: string }[];
  aborted: boolean;
}

class SyncEngine {
  private ids: Ids | null = null;

  private ensureIds(): Ids {
    if (!this.ids) {
      // After a reload the engine is cold while the account is still stored:
      // fall back to persisted credentials instead of demanding a login the
      // student already gave once. `sync` restores the session itself below.
      const stored = storage.ids.get();
      if (!stored?.VtopUsername) throw new Error("SyncEngine: not logged in");
      this.ids = stored;
    }
    return this.ids;
  }

  async login(ids: Ids, demoMode = false): Promise<VtopCreds> {
    this.ids = ids;
    const creds = await credentialManager.loginVtop(ids, { demoMode });
    // Published HERE rather than in a caller, because there is no single
    // caller: `Main.tsx` calls `syncEngine.login` directly from four places
    // (handleLogin, handleReloadRequest, and two branches), and `loginToVTOP` —
    // which looked like the choke point — is only a prop handed to child
    // components like BusFinder. Wiring the atom in `loginToVTOP` therefore left
    // it permanently empty on the main login path.
    //
    // `stateBridge` uses the same default-store pattern, which is why this is
    // safe without a jotai <Provider>.
    if (typeof window !== "undefined") {
      try {
        const { getDefaultStore } = await import("jotai");
        const { authorizedIDAtom } = await import("@/store/authAtoms");
        getDefaultStore().set(authorizedIDAtom, creds.authorizedID ?? "");
      } catch {
        // Never fail a login over a cosmetic state publish.
      }
    }
    return creds;
  }

  async loginEventHub(ids: Ids, demoMode = false): Promise<string> {
    this.ids = ids;
    return credentialManager.loginEventHub(ids, { demoMode });
  }

  async editCredentials(next: Ids): Promise<void> {
    this.ids = next;
    return credentialManager.editCredentials(next);
  }

  logout(): void {
    credentialManager.logout();
    this.ids = null;
    // Cleared with the session, so the next person to log in on this browser is
    // not gated on the previous one's authorizedID.
    if (typeof window !== "undefined") {
      void (async () => {
        try {
          const { getDefaultStore } = await import("jotai");
          const { authorizedIDAtom } = await import("@/store/authAtoms");
          getDefaultStore().set(authorizedIDAtom, "");
        } catch {
          /* never fail a logout over a cosmetic state publish */
        }
      })();
    }
  }

  getVtopCreds(): VtopCreds {
    const c = credentialManager.getStoredVtop();
    if (!c || !c.cookies) throw new Error("SyncEngine: not logged in");
    return c;
  }

  async sync<T = unknown>(
    name: string,
    args: Record<string, unknown> = {},
    opts: { silent?: boolean } = {},
  ): Promise<T> {
    const op = getOp(name);
    if (!op) throw new Error(`Unknown sync op: ${name}`);
    const ctx = makeCtx(this.ensureIds());
    // Silent runs suppress the feed at BOTH ends: this engine's own emits and
    // the `ctx.emit` ops use for their per-module lines. The feed is what the
    // app-wide session bridge turns into the "VTOP Sync" sheet, and only a
    // flow that owns the sheet's lifecycle (runPageSync, the reload sweep)
    // can close it — a raw `sync()` would leave it open forever.
    const emit: (e: ProgressEvent) => void = opts.silent ? () => {} : (e) => progressBus.emit(e);
    const opCtx = { ...ctx, emit };
    emit({ op: name, phase: "start" });
    try {
      // Sign in first when the op talks to VTOP and the session is missing or
      // stale — after a reload the session lives only in memory, so without
      // this every sync from a page that *looks* signed in would fail with
      // "Not authenticated". `ensureVtopSession` is a no-op while the session
      // is fresh, single-flights concurrent callers (a login costs a captcha
      // solve), and is skipped in demo mode, which never talks to VTOP.
      if (op.auth === "vtop" && !storage.demoMode.get()) {
        await credentialManager.ensureVtopSession();
      }
      const result = (await op.run(opCtx, args)) as T;
      if (!storage.demoMode.get()) {
        recordSyncTime(name);
        clearSyncFailure(name);
        // A VTOP-backed op just worked, so VTOP is up.
        if (op.auth === "vtop") setVtopState("up");
      }
      emit({ op: name, phase: "done" });
      return result;
    } catch (e) {
      const err = toEngineError(e);
      if (err.kind !== "aborted" && !storage.demoMode.get()) {
        recordSyncFailure(name, "message" in err ? err.message : "Sync failed", args);
      }
      emit({ op: name, phase: "error", error: err });
      throw e;
    }
  }

  /**
   * Run one op as a background backfill: silently, and without demanding a
   * login from *this* page session.
   *
   * After a reload the engine has never logged in (only `login` sets `ids`),
   * so `sync()` would refuse before the first request — ids fall back to the
   * persisted credentials inside `ensureIds`, and `sync` restores a missing
   * VTOP session on its own (signing in costs a captcha solve, so it is left
   * to the single-flight `ensureVtopSession` rather than duplicated here).
   * Nothing in this path has to prompt anyone.
   *
   * Used by callers that only want the op's persisted result and no visible
   * "VTOP Sync" sheet — e.g. the FFCS catalog's curriculum match fetching a
   * missing `/curriculum` payload.
   */
  async syncBackground<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    if (!this.ids) {
      const stored = storage.ids.get();
      if (!stored?.VtopUsername) throw new Error("SyncEngine: not logged in");
      this.ids = stored;
    }
    return this.sync<T>(name, args, { silent: true });
  }

  /**
   * Make sure there is a live VTOP session, then run the social sync.
   *
   * This is what the Social page's sync button calls. The two steps are kept
   * together deliberately: the social routes are all `auth: "vtop"`, and without
   * a session they fail in a way that is indistinguishable from "no friends"
   * (the op swallows its error into `lastError`). Logging in first makes the
   * button do the one thing the user actually asked for.
   */
  async syncSocial(args: Record<string, unknown> = {}): Promise<unknown> {
    // `this.ids` is normally set by `login`, but the Social page can be opened
    // before that resolves, so fall back to the persisted credentials rather
    // than failing with "not logged in".
    if (!this.ids) {
      const stored = storage.ids.get();
      if (!stored?.VtopUsername) {
        throw new Error("Add your VTOP credentials first — social sync needs an account.");
      }
      this.ids = stored;
    }
    await credentialManager.ensureVtopSession();
    return this.sync("social", args);
  }

  async syncAll(opts: SyncAllOptions): Promise<void> {
    // Legacy sweep: the quarterly tier with fire-and-forget background steps —
    // the cadence gate decides what is actually due.
    await this.syncMode("quarterly", opts, { awaitBackground: false });
  }

  /**
   * Run a named sync mode (built-in or custom).
   *
   * Foreground steps run sequentially; a `critical` op failure aborts the rest.
   * Background steps settle concurrently — awaited for `full` (honest progress),
   * fire-and-forget otherwise (legacy sweep behaviour). Every step goes through
   * `sync()`, so start/done/error still emit into the session log per module.
   */
  async syncMode(
    modeId: string,
    baseArgs: SyncModeOptions = {} as SyncModeOptions,
    opts: { awaitBackground?: boolean; signal?: AbortSignal } = {},
  ): Promise<SyncModeResult> {
    this.ensureIds();
    const mode = resolveMode(modeId, loadCustomModes());
    if (!mode) throw new Error(`Unknown sync mode: ${modeId}`);
    const { signal, awaitBackground = modeId === "quarterly" } = { ...baseArgs, ...opts };
    const { semesterId, calendarType, isHosteller, settings, demoMode, force, forceOps } = baseArgs;
    const syncTimes = getSyncTimes();
    /** Cadence gate: a step is fresh when its last success is inside its window. */
    const isFresh = (s: { every?: number; op: string }) => {
      if (force) return false;
      if (forceOps?.includes(s.op)) return false;
      if (!s.every || s.every <= 0) return false;
      const t = syncTimes[s.op];
      return typeof t === "number" && Date.now() - t < s.every * 86_400_000;
    };
    const allGradesRes = storage.allGrades.get();
    const argsFor = (extra?: Record<string, unknown>): Record<string, unknown> => ({
      semesterId,
      calendarType,
      isHosteller,
      settings,
      demoMode,
      allGradesRes,
      ...extra,
    });

    const results: SyncModeResults[] = [];
    const errors: { op: string; message: string }[] = [];
    let aborted = false;

    const foreground = foregroundSteps(mode);
    for (let start = 0; start < foreground.length;) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }

      const first = foreground[start];
      let end = start + 1;
      if (first.parallelGroup) {
        while (end < foreground.length && foreground[end].parallelGroup === first.parallelGroup) {
          end += 1;
        }
      }

      const batch = foreground.slice(start, end);
      const outcomes = await Promise.all(
        batch.map(async (s) => {
          if (isFresh(s)) return { step: s, skipped: true as const };
          try {
            return { step: s, value: await this.sync(s.op, argsFor(s.args)) } as const;
          } catch (error) {
            return {
              step: s,
              error,
              message: error instanceof Error ? error.message : String(error),
            } as const;
          }
        }),
      );

      let criticalFailed = false;
      for (const outcome of outcomes) {
        if ("skipped" in outcome) {
          results.push({ op: outcome.step.op, value: null, skipped: true });
        } else if ("error" in outcome) {
          errors.push({ op: outcome.step.op, message: outcome.message });
          if (getOp(outcome.step.op)?.critical) criticalFailed = true;
        } else {
          results.push({ op: outcome.step.op, value: outcome.value });
        }
      }

      if (criticalFailed) {
        aborted = true;
        break;
      }
      start = end;
    }

    const bg = backgroundSteps(mode).map((s) => {
      if (isFresh(s)) {
        results.push({ op: s.op, value: null, skipped: true });
        return Promise.resolve();
      }
      return this.sync(s.op, argsFor(s.args)).then(
        (value) => results.push({ op: s.op, value }),
        (e: unknown) => errors.push({ op: s.op, message: e instanceof Error ? e.message : String(e) }),
      );
    });
    if (awaitBackground) {
      await Promise.all(bg);
    } else {
      // Legacy sweep: never let a background failure surface unhandled.
      Promise.all(bg).catch(() => {});
    }
    return { mode, results, errors, aborted };
  }

  subscribe(cb: (e: ProgressEvent) => void): () => void {
    return progressBus.subscribe(cb);
  }

  cancelAll(reason = "Sync cancelled"): void {
    cancelAllRequests(reason);
  }

  resetSignal(): AbortSignal {
    return resetActiveSignal();
  }
}

import "./operations";

export const syncEngine = new SyncEngine();

export function clearEventHubSession(): void {
  credentialManager.clearEventHub();
}

export function loginToEventHub(ids: Ids, demoMode = false): Promise<string> {
  return syncEngine.loginEventHub(ids, demoMode);
}

export function getVtopCreds(): VtopCreds {
  return syncEngine.getVtopCreds();
}

/**
 * Raised by `eventHubRequest` when an Event Hub route answers with an error.
 *
 * Carries the route's own `reason` where it sent one (`session_expired`,
 * `invalid_credentials`, `missing_credentials`) so a caller can tell "your
 * session died, try again" from "these credentials are wrong", which are very
 * different things to show a user.
 */
export class EventHubError extends Error {
  readonly reason?: string;
  constructor(message: string, reason?: string) {
    super(message);
    this.name = "EventHubError";
    this.reason = reason;
  }
}

/**
 * Call an Event Hub route with the cached session attached.
 *
 * The three things a raw `api("events/…", { auth: "none" })` call gets wrong,
 * and why this exists:
 *
 *  - **No session.** Every Event Hub route falls back to logging in from
 *    `username`/`password` when `jsessionid` is absent, so an action like
 *    1-Click Register spent a full login round trip to VIT (with TLS
 *    verification disabled server-side) before doing any work. `ensureEventHubSession`
 *    hands over the session the sync engine already holds.
 *  - **No expiry recovery.** With a session attached the routes can *tell* us
 *    the session died — they answer `401` with `reauthenticate: true` — and we
 *    drop the dead one and try once more. That signal is unreachable when we
 *    never send a session, so a stale cache was invisible to the client.
 *  - **Silent failure.** `apiRequest` returns the parsed body for any status,
 *    so a `400`/`500` arrives as data. Every Event Hub route puts its failure
 *    in an `error` field, so that is treated as a throw here — otherwise a
 *    failed registration is a button press with no visible result at all.
 */
export async function eventHubRequest<T = any>(
  ids: Ids,
  path: string,
  body: Record<string, unknown> = {},
  opts: { method?: "GET" | "POST" } = {},
): Promise<T> {
  const demoMode = ids?.VtopUsername === "demo";
  const hasBody = Object.keys(body).length > 0;

  const send = async (): Promise<any> => {
    // `ensureEventHubSession`, not `loginEventHub`: the latter returns a cached
    // session with no age check, so an expired one would be reused forever.
    const jsessionid = demoMode ? "" : await credentialManager.ensureEventHubSession(ids, { demoMode });
    return apiRequest(path, {
      method: opts.method ?? (hasBody ? "POST" : "GET"),
      body: hasBody ? { ...body, ...(jsessionid ? { jsessionid } : {}) } : undefined,
      // The session is already in the body, so the layer must not add another.
      auth: "none",
    });
  };

  const first = await send();
  // One retry, and only one: a session that keeps coming back marked dead is a
  // problem to report, not to keep retrying against.
  const res = first?.reauthenticate ? (credentialManager.clearEventHub(), await send()) : first;
  if (res?.error) {
    throw new EventHubError(String(res.error), res.reason);
  }
  return res as T;
}
