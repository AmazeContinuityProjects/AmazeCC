import { useSyncExternalStore } from "react";
import type { ProgressEvent } from "./types";
import { getOpMeta } from "./operation-registry";
import { classifyAuthFailure, isCaptchaFailMessage } from "./errors";
import { subscribeUniccLogEvents } from "../unicc-fallback";
import { cancelAllRequests, resetActiveSignal } from "./request-layer";
import { friendlyErrorWithDetail } from "./errors";
import { diffSnapshots, takeSnapshot, type DataSnapshot, type SyncChanges } from "../syncChanges";
import { recordSyncLog } from "../syncLog";
import { trackCustomEvent } from "../posthog";

/** Why a sync failed, as one of a few words: the message itself can hold details. */
function failureReason(lines: SyncLogLine[]): string {
  const errors = lines.filter((l) => l.status === "error").map((l) => l.text);
  const has = (test: (text: string) => unknown) => errors.some((text) => test(text));
  if (has((t) => classifyAuthFailure(t) === "bad-credentials")) return "wrong_password";
  if (has(isCaptchaFailMessage)) return "captcha";
  if (has((t) => /VTOP is down|unreachable/i.test(t))) return "vtop_down";
  if (has((t) => /offline|no internet/i.test(t))) return "offline";
  if (has((t) => /time[d ]*out|failed to fetch|couldn't reach|could not answer|\b5\d\d\b/i.test(t)))
    return "our_server";
  return "other";
}

export type SyncLineStatus = "success" | "error" | "pending" | "info" | "loading";

export interface SyncLogLine {
  text: string;
  status: SyncLineStatus;
}

export type SyncOutcome = "success" | "error" | null;

/** Non-run reasons the sheet can be opened; drives a notice instead of progress. */
export type SyncNotice = "offline" | "login" | null;

/**
 * Where an open session draws itself.
 *
 * `sheet` is the normal floating notification. `inline` means an in-page host
 * is rendering the run itself — the first-run onboarding hero draws the full
 * sync progress screen, so the modal must stay out of the way instead of
 * popping over it.
 */
export type SyncPresentation = "sheet" | "inline";

interface SyncSessionState {
  open: boolean;
  title: string;
  lines: SyncLogLine[];
  progress: number;
  runId: number;
  /** Set when the run finishes; drives the success tick. Null while running. */
  outcome: SyncOutcome;
  /** Set when the sheet was opened to report a condition, not a live run. */
  notice: SyncNotice;
  /**
   * The login notice was opened for a page that owns its own follow-up work
   * (the grade predictor): authenticate only, no app-wide timetable/profile
   * sync after the sign-in.
   */
  loginLight: boolean;
  presentation: SyncPresentation;
  /** Incremented for noteworthy info/errors so the floating notification expands. */
  attentionVersion: number;
  /** What the finished run changed (new marks, attendance…); null while running. */
  changes: SyncChanges | null;
}

const MAX_LINES = 60;
const DEFAULT_HOLD_MS = 2500;

function isRoutineSyncInfo(text: string): boolean {
  return /^(starting background sync|loading past semester data from cache)/i.test(text.trim());
}

let state: SyncSessionState = {
  open: false,
  title: "",
  lines: [],
  progress: 0,
  runId: 0,
  outcome: null,
  notice: null,
  loginLight: false,
  presentation: "sheet",
  attentionVersion: 0,
  changes: null,
};
// The saved data when the current run started, to say what it changed.
let runSnapshot: DataSnapshot | null = null;
let runStartedAt = 0;
const listeners = new Set<() => void>();
let closeTimer: ReturnType<typeof setTimeout> | null = null;
// Run dismissed by the user mid-flight: later events from the same run must
// not pop the sheet back open.
let dismissedRunId = -1;
// A raw `syncEngine.sync()` call can own its notification when no screen-level
// sync flow opened one. Track concurrent operations so the auto-owned sheet
// closes only after all of them finish.
let engineManagedRunId = -1;
let engineActiveOperations = 0;
let engineRunFailed = false;
let engineRunAborted = false;

function resetEngineOwnership() {
  engineManagedRunId = -1;
  engineActiveOperations = 0;
  engineRunFailed = false;
  engineRunAborted = false;
}

function isEngineOwnedRun(runId: number = state.runId): boolean {
  return engineManagedRunId === runId;
}

function emit() {
  listeners.forEach((l) => l());
}

export function openSyncSession(title: string, notice: SyncNotice = null) {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  resetActiveSignal();
  // If a manual session takes over while engine-owned ops are active, suppress
  // late auto-reopens from those orphaned ops.
  const orphaningEngineRun = isEngineOwnedRun() && engineActiveOperations > 0;
  dismissedRunId = orphaningEngineRun ? state.runId : -1;
  resetEngineOwnership();
  state = {
    open: true,
    title,
    lines: [{ text: `${title}…`, status: "loading" }],
    progress: 0,
    runId: state.runId + 1,
    outcome: null,
    notice,
    loginLight: false,
    // Runs are independent of who is drawing them: flipping presentation
    // mid-run must not be undone by the next `openSyncSession`.
    presentation: state.presentation,
    attentionVersion: notice ? 1 : 0,
    changes: null,
  };
  // A real run (not an offline/login notice): remember the data as it was.
  runSnapshot = notice ? null : safeSnapshot();
  runStartedAt = Date.now();
  emit();
}

function safeSnapshot(): DataSnapshot | null {
  try {
    return takeSnapshot();
  } catch {
    return null;
  }
}

/** Switch between the floating sheet and an in-page host (see `SyncPresentation`). */
export function setSyncPresentation(next: SyncPresentation) {
  if (state.presentation === next) return;
  state = { ...state, presentation: next };
  emit();
}

/**
 * Open the sheet as a connectivity notice instead of a sync run: no request is
 * fired, the sheet just explains the browser is offline and offers a retry.
 */
export function openOfflineSyncSession() {
  openSyncSession("You're Offline", "offline");
}

/**
 * Open the sheet as a VTOP login notice, allowing unauthenticated or guest users
 * to authenticate directly inside the sync engine bottom sheet.
 *
 * `light` is for a caller that runs its own follow-up sync after sign-in (the
 * grade predictor's single op): the sheet authenticates and closes instead of
 * pulling the app's timetable and profile too.
 */
export function openLoginSyncSession(title: string = "Sign in with VTOP", options?: { light?: boolean }) {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  resetActiveSignal();
  const orphaningEngineRun = isEngineOwnedRun() && engineActiveOperations > 0;
  dismissedRunId = orphaningEngineRun ? state.runId : -1;
  resetEngineOwnership();
  state = {
    open: true,
    title,
    lines: [],
    progress: 0,
    runId: state.runId + 1,
    outcome: null,
    notice: "login",
    loginLight: options?.light === true,
    presentation: state.presentation,
    attentionVersion: 1,
    changes: null,
  };
  runSnapshot = null;
  emit();
}

/** Update the notice condition of the active sync session. */
export function setSyncNotice(notice: SyncNotice) {
  state = { ...state, notice };
  emit();
}

/** Open only when no session is active (safe for concurrent flows). */
export function ensureSyncSession(title: string) {
  if (!state.open && dismissedRunId !== state.runId) {
    openSyncSession(title);
  }
}

export function appendSyncLine(text: string, status: SyncLineStatus = "info") {
  if (!state.open) return;
  const noteworthy =
    state.presentation === "sheet" && (status === "error" || (status === "info" && !isRoutineSyncInfo(text)));
  state = {
    ...state,
    lines: [...state.lines, { text, status }].slice(-MAX_LINES),
    attentionVersion: state.attentionVersion + (noteworthy ? 1 : 0),
  };
  emit();
}

export function setSyncProgress(n: number) {
  if (!state.open) return;
  state = { ...state, progress: Math.max(0, Math.min(100, n)) };
  emit();
}

export function bumpSyncProgress(delta: number) {
  setSyncProgress(state.progress + delta);
}

/**
 * Close the session, holding the final state visible for holdMs first so a
 * success tick (or the error log) is actually seen before dismissing.
 *
 * A run that died on the sign-in (`"Invalid Username / Password"`, a rate
 * limit, a bare "login failed") is the exception: it is held open until
 * dismissed, because the sheet is where the password prompt and its CTA
 * live, and a timed close would take them away before the student can act.
 */
export const LAST_SYNC_KEY = "amazecc.lastSyncAt";
export const LAST_SYNC_EVENT = "amazecc:last-sync";

/** Milliseconds timestamp of the last successful sync, or null. */
export function readLastSyncAt(): number | null {
  try {
    const v = Number(localStorage.getItem(LAST_SYNC_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function closeSyncSession(holdMs: number = DEFAULT_HOLD_MS, outcome: Exclude<SyncOutcome, null> = "success") {
  if (!state.open) return;
  setSyncProgress(100);
  if (state.outcome === null && !state.notice) {
    trackCustomEvent("sync_finished", {
      result: outcome,
      ...(outcome === "error" ? { reason: failureReason(state.lines) } : {}),
    });
  }
  // What this run changed, and one line in the sync log.
  let changes: SyncChanges | null = null;
  if (runSnapshot) {
    const after = outcome === "success" ? safeSnapshot() : null;
    changes = after ? diffSnapshots(runSnapshot, after) : null;
    const firstError = state.lines.find((l) => l.status === "error")?.text;
    try {
      recordSyncLog({
        at: Date.now(),
        title: state.title,
        ok: outcome === "success",
        ms: Date.now() - runStartedAt,
        changes,
        ...(outcome === "error" && firstError ? { error: friendlyErrorWithDetail(firstError) } : {}),
      });
    } catch {
      /* the log is a convenience */
    }
    runSnapshot = null;
  }
  state = { ...state, outcome, changes };
  // When the data last synced, for "Synced 12 min ago" (critique #33).
  if (outcome === "success") {
    try {
      localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
      window.dispatchEvent(new Event(LAST_SYNC_EVENT));
    } catch {
      // storage blocked: the label just stays hidden
    }
  }
  emit();

  // Nothing this run can fix on its own, so the hold would only take the CTA
  // away. `dismissSyncSession` (the sheet's X or Dismiss) is the way out.
  const signInFailure =
    outcome === "error" && state.lines.some((l) => l.status === "error" && classifyAuthFailure(l.text) !== null);
  const isVtopDownFailure =
    outcome === "error" &&
    state.lines.some(
      (l) => l.status === "error" && /vtop.*down|vtopcc\.vit\.ac\.in.*down|portal unreachable/i.test(l.text),
    );
  if (signInFailure || isVtopDownFailure) return;

  const runId = state.runId;
  // Keep an auto-expanded error visible long enough to read even when a caller
  // requested an immediate close for a non-actionable failure.
  // A run that changed something stays up long enough to tap "What's new".
  const changedSomething = outcome === "success" && (changes?.items.length ?? 0) > 0;
  const visibleHoldMs = Math.max(
    holdMs,
    outcome === "error" && state.attentionVersion > 0 ? DEFAULT_HOLD_MS : 0,
    changedSomething ? 8000 : 0,
  );
  if (closeTimer) clearTimeout(closeTimer);
  closeTimer = setTimeout(() => {
    if (state.runId === runId) {
      if (isEngineOwnedRun(runId)) resetEngineOwnership();
      state = { ...state, open: false };
      emit();
    }
    closeTimer = null;
  }, visibleHoldMs);
}

/** User-dismissed mid-flight: close now, cancel in-flight requests, and suppress re-opens from this run. */
export function dismissSyncSession() {
  runSnapshot = null;
  const shouldCancel = state.open && state.notice !== "offline";
  dismissedRunId = state.runId;
  resetEngineOwnership();
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  if (shouldCancel) cancelAllRequests("Sync dismissed by user");
  if (state.open) {
    state = { ...state, open: false };
    emit();
  }
}

export function isSyncSessionOpen() {
  return state.open;
}

function getSnapshot(): SyncSessionState {
  return state;
}

/** Test/consumer read access to the current snapshot. */
export function getSyncSessionSnapshot(): SyncSessionState {
  return getSnapshot();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useSyncSession(): SyncSessionState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

const STATUS_EMOJI: Record<SyncLineStatus, string> = {
  success: "✅",
  error: "❌",
  pending: "⏳",
  info: "📝",
  loading: "⏳",
};

/** Serialize session lines into the legacy message-string format. */
export function formatSessionMessage(lines: SyncLogLine[]): string {
  return lines.map((l) => `${STATUS_EMOJI[l.status]} ${l.text}`).join("\n");
}

// Engine op -> human label + progress weight for a full login sweep (~100).
// Includes per-request child ops emitted inside the "core" parent op.
//
// Labels prefer the op metadata in `operation-registry.ts` (the editor and
// pickers read the same source); the table below is the fallback for ops
// registered without meta and fixes the progress deltas the tests assert on.
const OP_LABELS: Record<string, { label: string; delta: number }> = {
  attendanceMarks: { label: "Attendance & Marks", delta: 25 },
  marksStats: { label: "Cohort statistics", delta: 5 },
  studentProfile: { label: "Profile details", delta: 5 },
  core: { label: "Core data bundle", delta: 9 },
  grades: { label: "Grades", delta: 8 },
  schedule: { label: "Exam schedule", delta: 8 },
  hostel: { label: "Hostel details", delta: 5 },
  calendar: { label: "Academic calendar", delta: 8 },
  "all-grades": { label: "All grades history", delta: 8 },
  coursePage: { label: "Course details", delta: 5 },
  curriculum: { label: "Curriculum", delta: 5 },
  transport: { label: "Transport data", delta: 5 },
  events: { label: "Registered events", delta: 5 },
  officialOd: { label: "Official OD records", delta: 5 },
  pastAttendance: { label: "Past semester attendance", delta: 5 },
  fresher: { label: "Fresher / EPT data", delta: 5 },
  buses: { label: "Bus routes", delta: 5 },
  bulk: { label: "Additional records cache", delta: 5 },
  lms: { label: "Moodle data", delta: 10 },
  social: { label: "Friends & groups", delta: 5 },
};

/**
 * Human label for an op: registry metadata first, legacy table second, raw
 * name last. Exported for the mode picker and editor badges.
 */
export function getOpLabel(op: string): string {
  return getOpMeta(op)?.label ?? OP_LABELS[op]?.label ?? op;
}

/** Routes the request layer can hand to UniCC, in the words the log uses. */
const UNICC_ROUTE_LABELS: Record<string, string> = {
  login: "sign-in",
  attendance: "attendance",
  grades: "grades",
  "all-grades": "all-grades",
  calendar: "academic calendar",
  schedule: "exam schedule",
  hostel: "hostel details",
  "lms-data": "Moodle data",
  "vitol-data": "VITOL data",
};

const routeLabel = (path: string) => UNICC_ROUTE_LABELS[path] ?? path;

/**
 * Say, per request, who answered it and when the other server was skipped.
 *
 * The op lines say *what* was fetched; this says *who fetched it*. Without it a
 * third party can end up serving a student's whole login and the log looks
 * identical to a normal one — which is the invisibility that made the earlier
 * origin-swap bug so easy to miss.
 *
 * Only the interesting transitions are logged. A request AmazeCC answers with no
 * trouble produces no line, because the op line already covers it; emitting one
 * per routine request would bury the two a student actually needs to see.
 *
 * `appendSyncLine` no-ops when no session is open, so nothing is recorded
 * outside a visible run.
 */
subscribeUniccLogEvents((e) => {
  if (e.type === "unicc_served") {
    appendSyncLine(`${routeLabel(e.path)} served by UniCC API`, "info");
  } else if (e.type === "fell_back_to_unicc") {
    appendSyncLine(`AmazeCC API failed — falling back to UniCC for ${routeLabel(e.path)}`, "error");
  } else {
    appendSyncLine(`UniCC API could not answer ${routeLabel(e.path)} — using AmazeCC API`, "error");
  }
});

/**
 * Feed a raw engine progress event into the session so the log reflects
 * what actually fetched — success or failure — per module.
 */
export function handleEngineProgressEvent(e: ProgressEvent) {
  const meta = OP_LABELS[e.op] || { label: getOpLabel(e.op), delta: 5 };
  const manualOpen = state.open && !isEngineOwnedRun();
  const isDismissedRun = dismissedRunId !== null && dismissedRunId === state.runId && !isEngineOwnedRun();

  // Manual session owns UI. Suppress orphaned engine events after takeover.
  // Keep legacy manual-session logging for non-takeover sessions.
  const takeoverSuppressed = manualOpen && dismissedRunId !== -1;
  if (takeoverSuppressed) return;
  // Never resurrect or mutate UI for an explicitly dismissed run.
  if (isDismissedRun) return;

  if (e.phase === "start") {
    if (manualOpen) {
      appendSyncLine(`Fetching ${meta.label}…`, "loading");
      return;
    }
    if (state.open && isEngineOwnedRun() && engineActiveOperations === 0 && state.outcome !== null) {
      // A second standalone action began while the previous result was being
      // held on screen. Give the new action its own progress lifecycle.
      openSyncSession("VTOP Sync");
      engineManagedRunId = state.runId;
    } else if (!state.open) {
      openSyncSession("VTOP Sync");
      engineManagedRunId = state.runId;
    }
    if (!isEngineOwnedRun()) return;
    engineActiveOperations++;
    appendSyncLine(`Fetching ${meta.label}…`, "loading");
  } else if (e.phase === "done") {
    if (manualOpen) {
      appendSyncLine(`${meta.label} fetched`, "success");
      return;
    }
    if (!state.open) return;
    if (!isEngineOwnedRun()) return;
    appendSyncLine(`${meta.label} fetched`, "success");
    bumpSyncProgress(meta.delta);
    finishEngineManagedOperation(false);
  } else if (e.phase === "error") {
    const isAbort = e.error?.kind === "aborted";
    const detail = !isAbort && e.error && "message" in e.error ? ` — ${friendlyErrorWithDetail(e.error.message)}` : "";
    const line = `${meta.label} ${isAbort ? "cancelled" : `failed${detail}`}`;
    const status = isAbort ? ("info" as const) : ("error" as const);
    if (manualOpen) {
      appendSyncLine(line, status);
      return;
    }
    if (!state.open) return;
    if (!isEngineOwnedRun()) return;
    appendSyncLine(line, status);
    finishEngineManagedOperation(!isAbort, isAbort);
  }
}

function finishEngineManagedOperation(failed: boolean, aborted = false) {
  if (!isEngineOwnedRun()) return;
  engineRunFailed ||= failed;
  engineRunAborted ||= aborted;
  engineActiveOperations = Math.max(0, engineActiveOperations - 1);
  if (engineActiveOperations === 0) {
    const outcome = engineRunFailed ? "error" : engineRunAborted ? "error" : "success";
    closeSyncSession(DEFAULT_HOLD_MS, outcome);
  }
}
