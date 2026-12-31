import { credentialManager } from "./credential-manager";
import { progressBus } from "./progress-bus";
import { getOp, makeCtx } from "./operation-registry";
import { registerDefaultOps } from "./operations";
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
export { registerDefaultOps, ensureDefaultOpsRegistered } from "./operations";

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
  force?: boolean;
  forceOps?: string[];
  awaitBackground?: boolean;
  signal?: AbortSignal;
}
export interface SyncModeResults {
  op: string;
  value: unknown;
  skipped?: boolean;
}
export interface SyncModeResult {
  mode: SyncMode;
  results: SyncModeResults[];
  errors: { op: string; message: string }[];
  aborted: boolean;
}

const isAbortError = (error: unknown) =>
  (error instanceof DOMException && error.name === "AbortError") ||
  (typeof error === "object" && error !== null && (error as { kind?: string }).kind === "aborted");

class SyncRunner {
  async run<T = unknown>(
    name: string,
    args: Record<string, unknown> = {},
    opts: { silent?: boolean } = {},
  ): Promise<T> {
    const op = getOp(name);
    if (!op) throw new Error(`Unknown sync op: ${name}`);
    const ctx = makeCtx(credentialManager.getIds());
    const emit: (e: ProgressEvent) => void = opts.silent ? () => {} : (e) => progressBus.emit(e);
    const opCtx = { ...ctx, emit };
    emit({ op: name, phase: "start" });
    try {
      if (op.auth === "vtop" && !storage.demoMode.get()) await credentialManager.ensureVtopSession();
      const result = (await op.run(opCtx, args)) as T;
      if (!storage.demoMode.get()) {
        recordSyncTime(name);
        clearSyncFailure(name);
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
}

class SyncEngine {
  private readonly runner = new SyncRunner();

  async login(ids: Ids, demoMode = false): Promise<VtopCreds> {
    credentialManager.setIds(ids);
    const creds = await credentialManager.loginVtop(ids, { demoMode });
    if (typeof window !== "undefined") {
      try {
        const { getDefaultStore } = await import("jotai");
        const { authorizedIDAtom } = await import("@/store/authAtoms");
        getDefaultStore().set(authorizedIDAtom, creds.authorizedID ?? "");
      } catch {
        /* never fail login */
      }
    }
    return creds;
  }
  async loginEventHub(ids: Ids, demoMode = false): Promise<string> {
    credentialManager.setIds(ids);
    return credentialManager.loginEventHub(ids, { demoMode });
  }
  async editCredentials(next: Ids): Promise<void> {
    credentialManager.setIds(next);
    return credentialManager.editCredentials(next);
  }
  logout(): void {
    credentialManager.logout();
    credentialManager.clearIds();
    if (typeof window !== "undefined") {
      void (async () => {
        try {
          const { getDefaultStore } = await import("jotai");
          const { authorizedIDAtom } = await import("@/store/authAtoms");
          getDefaultStore().set(authorizedIDAtom, "");
        } catch {
          /* ignore */
        }
      })();
    }
  }
  getVtopCreds(): VtopCreds {
    const c = credentialManager.getStoredVtop();
    if (!c || !c.cookies) throw new Error("SyncEngine: not logged in");
    return c;
  }
  sync<T = unknown>(name: string, args: Record<string, unknown> = {}, opts: { silent?: boolean } = {}): Promise<T> {
    return this.runner.run<T>(name, args, opts);
  }
  async syncBackground<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    credentialManager.getIds();
    return this.runner.run<T>(name, args, { silent: true });
  }
  async syncSocial(args: Record<string, unknown> = {}): Promise<unknown> {
    credentialManager.getIds();
    await credentialManager.ensureVtopSession();
    return this.runner.run("social", args);
  }
  async syncAll(opts: SyncAllOptions): Promise<void> {
    await this.syncMode("quarterly", opts, { awaitBackground: false });
  }

  async syncMode(
    modeId: string,
    baseArgs: SyncModeOptions = {} as SyncModeOptions,
    opts: { awaitBackground?: boolean; signal?: AbortSignal } = {},
  ): Promise<SyncModeResult> {
    const mode = resolveMode(modeId, loadCustomModes());
    if (!mode) throw new Error(`Unknown sync mode: ${modeId}`);
    const { signal, awaitBackground = modeId === "quarterly" } = { ...baseArgs, ...opts };
    const { semesterId, calendarType, isHosteller, settings, demoMode, force, forceOps } = baseArgs;
    const syncTimes = getSyncTimes();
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
    let stopBackground = false;
    const foreground = foregroundSteps(mode);

    for (let start = 0; start < foreground.length;) {
      if (signal?.aborted) {
        aborted = true;
        stopBackground = true;
        break;
      }
      const first = foreground[start];
      let end = start + 1;
      if (first.parallelGroup) {
        while (end < foreground.length && foreground[end].parallelGroup === first.parallelGroup) end++;
      }
      const batch = foreground.slice(start, end);
      const outcomes = await Promise.all(
        batch.map(async (s) => {
          if (signal?.aborted)
            return { step: s, error: new DOMException("Aborted", "AbortError"), message: "Aborted" } as const;
          if (isFresh(s)) return { step: s, skipped: true as const };
          try {
            return { step: s, value: await this.sync(s.op, argsFor(s.args)) } as const;
          } catch (error) {
            return { step: s, error, message: error instanceof Error ? error.message : String(error) } as const;
          }
        }),
      );
      let criticalFailed = false;
      for (const outcome of outcomes) {
        if ("skipped" in outcome) {
          results.push({ op: outcome.step.op, value: null, skipped: true });
          continue;
        }
        if ("error" in outcome) {
          if (isAbortError(outcome.error)) {
            aborted = true;
            stopBackground = true;
            continue;
          }
          errors.push({ op: outcome.step.op, message: outcome.message });
          if (getOp(outcome.step.op)?.critical) criticalFailed = true;
          continue;
        }
        results.push({ op: outcome.step.op, value: outcome.value });
      }
      if (criticalFailed || aborted) {
        aborted = true;
        break;
      }
      start = end;
    }

    const runBg = async (targetResults: SyncModeResults[], targetErrors: { op: string; message: string }[]) => {
      const tasks = backgroundSteps(mode).map(async (s) => {
        if (signal?.aborted) {
          aborted = true;
          return;
        }
        if (isFresh(s)) {
          targetResults.push({ op: s.op, value: null, skipped: true });
          return;
        }
        try {
          targetResults.push({ op: s.op, value: await this.sync(s.op, argsFor(s.args)) });
        } catch (e: unknown) {
          if (isAbortError(e)) {
            aborted = true;
            return;
          }
          targetErrors.push({ op: s.op, message: e instanceof Error ? e.message : String(e) });
        }
      });
      await Promise.allSettled(tasks);
    };

    if (!stopBackground) {
      if (awaitBackground) await runBg(results, errors);
      else {
        // Fire-and-forget: best-effort background execution. Results may settle later.
        void runBg(results, errors);
      }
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

// Explicit bootstrap (no side-effect import). Safe/idempotent; preserves legacy behavior.
registerDefaultOps();

export const syncEngine = new SyncEngine();
export const syncApi = {
  login: (ids: Ids, demoMode = false) => syncEngine.login(ids, demoMode),
  logout: () => syncEngine.logout(),
  editCredentials: (next: Ids) => syncEngine.editCredentials(next),
  runOp: <T = unknown>(name: string, args: Record<string, unknown> = {}, opts?: { silent?: boolean }) =>
    syncEngine.sync<T>(name, args, opts),
  runMode: (modeId: string, baseArgs?: SyncModeOptions, opts?: { awaitBackground?: boolean; signal?: AbortSignal }) =>
    syncEngine.syncMode(modeId, baseArgs, opts),
  syncAll: (opts: SyncAllOptions) => syncEngine.syncAll(opts),
  getVtopCreds: () => syncEngine.getVtopCreds(),
  subscribe: (cb: (e: ProgressEvent) => void) => syncEngine.subscribe(cb),
  cancelAll: (reason?: string) => syncEngine.cancelAll(reason),
  resetSignal: () => syncEngine.resetSignal(),
  api: apiRequest,
  eventHub: eventHubRequest,
};

export function clearEventHubSession(): void {
  credentialManager.clearEventHub();
}
export function loginToEventHub(ids: Ids, demoMode = false): Promise<string> {
  return syncEngine.loginEventHub(ids, demoMode);
}
export function getVtopCreds(): VtopCreds {
  return syncEngine.getVtopCreds();
}

export class EventHubError extends Error {
  readonly reason?: string;
  constructor(message: string, reason?: string) {
    super(message);
    this.name = "EventHubError";
    this.reason = reason;
  }
}

/** Envelope every Event Hub route wraps its result in before returning it. */
interface EventHubEnvelope {
  reauthenticate?: boolean;
  error?: string;
  reason?: string;
  [key: string]: unknown;
}

export async function eventHubRequest<T = unknown>(
  ids: Ids,
  path: string,
  body: Record<string, unknown> = {},
  opts: { method?: "GET" | "POST" } = {},
): Promise<T> {
  const demoMode = ids?.VtopUsername === "demo";
  const send = async (): Promise<EventHubEnvelope> => {
    const jsessionid = demoMode ? "" : await credentialManager.ensureEventHubSession(ids, { demoMode });
    const method = opts.method ?? (Object.keys(body).length > 0 ? "POST" : "GET");
    const merged = { ...body, ...(jsessionid ? { jsessionid } : {}) };
    return apiRequest(path, {
      method,
      ...(method === "GET" ? { query: jsessionid ? { jsessionid } : undefined } : { body: merged }),
      auth: "none",
    });
  };
  const first = await send();
  const res = first?.reauthenticate ? (credentialManager.clearEventHub(), await send()) : first;
  if (res?.error) throw new EventHubError(String(res.error), res.reason);
  return res as T;
}
