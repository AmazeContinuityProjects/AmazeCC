import { syncEngine } from "./index";
import {
  appendSyncLine,
  closeSyncSession,
  openOfflineSyncSession,
  openSyncSession,
  setSyncProgress,
} from "./sync-session";
import { friendlyErrorWithDetail } from "./errors";

export interface PageSyncStep {
  /** Registered engine op, e.g. `"grades"` or `"bulk"`. */
  op: string;
  args?: Record<string, unknown>;
  /** Mirror the result into local component state (atoms are already set). */
  apply?: (result: any) => void | Promise<void>;
  /** Adjacent steps with the same group are independent and may run together. */
  parallelGroup?: string;
}

export interface PageSyncOptions {
  /** Sheet title, e.g. `"Exam Schedule"`. */
  title: string;
  steps: PageSyncStep[];
  /** Closing line on success, e.g. `"Grades reloaded successfully"`. */
  doneLine?: string;
}

/**
 * One screen's reload, run exactly once through the engine with a guaranteed
 * session lifecycle: open → run → 100 → close (or 0 → close on error).
 *
 * Every screen-level refresh should go through here instead of re-deriving
 * the open/progress/close sequence. Per-op start/done lines come from
 * the engine feed itself, so callers only add their closing line.
 *
 * Returns the last step's result, or `null` when offline (the offline notice
 * is shown instead). Rethrows on failure after closing the session as an
 * error, so callers can still set local error/loading state.
 */
export async function runPageSync<T = any>(opts: PageSyncOptions): Promise<T | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    openOfflineSyncSession();
    return null;
  }
  openSyncSession(opts.title);
  try {
    let last: any = null;
    const totalSteps = opts.steps.length;
    let completedSteps = 0;
    for (let start = 0; start < opts.steps.length;) {
      const first = opts.steps[start];
      let end = start + 1;
      if (first.parallelGroup) {
        while (end < opts.steps.length && opts.steps[end].parallelGroup === first.parallelGroup) {
          end += 1;
        }
      }

      // Wait for every member even if one fails. That keeps the visible session
      // open until all work in this explicitly independent group has settled.
      const settled = await Promise.allSettled(
        opts.steps.slice(start, end).map(async (step) => {
          const result = await syncEngine.sync(step.op, step.args ?? {});
          await step.apply?.(result);
          return result;
        }),
      );
      let firstError: unknown;
      let hasError = false;
      for (const result of settled) {
        if (result.status === "rejected") {
          if (!hasError) firstError = result.reason;
          hasError = true;
        } else {
          last = result.value;
        }
      }
      if (hasError) throw firstError;
      completedSteps += end - start;
      if (totalSteps > 0) {
        setSyncProgress(Math.round((completedSteps / totalSteps) * 100));
      }
      start = end;
    }
    if (opts.doneLine) appendSyncLine(opts.doneLine, "success");
    setSyncProgress(100);
    closeSyncSession();
    return last as T;
  } catch (err: any) {
    if (err?.name === "AbortError") {
      appendSyncLine("Sync cancelled.", "info");
      setSyncProgress(0);
      closeSyncSession(0, "error");
      return null;
    }
    appendSyncLine(friendlyErrorWithDetail(err instanceof Error ? err.message : null), "error");
    setSyncProgress(0);
    closeSyncSession(4000, "error");
    throw err;
  }
}
