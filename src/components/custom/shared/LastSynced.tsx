"use client";

import { useState, useSyncExternalStore } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useNow } from "@/lib/useNow";
import {
  formatSyncAge,
  getSyncFailures,
  getSyncTimes,
  lastSyncedAt,
  openFailure,
  STALE_AFTER_MS,
  subscribeSyncTimes,
} from "@/lib/syncTimes";
import { getOpMeta } from "@/lib/sync-engine/operation-registry";
import { friendlyErrorMessage } from "@/lib/sync-engine/errors";

const EMPTY = {};

/**
 * "Updated 5 min ago" for the sync ops behind a screen. Turns amber after a day
 * so old cached data never passes for live data, and when the last refresh of
 * one of these ops failed it says so and offers a retry of just that op
 * (replaying the failed call's own arguments). Renders nothing until the op
 * has synced or failed at least once (demo mode records neither).
 */
export default function LastSynced({
  ops,
  className = "",
  show = "all",
}: {
  ops: readonly string[];
  className?: string;
  /**
   * "failure": only a failed refresh (for the top of a page, where Retry is
   * useful). "success": only the quiet "Updated …" line (the page footer).
   */
  show?: "all" | "failure" | "success";
}) {
  const times = useSyncExternalStore(subscribeSyncTimes, getSyncTimes, () => EMPTY);
  const fails = useSyncExternalStore(subscribeSyncTimes, getSyncFailures, () => EMPTY);
  const now = useNow();
  const [retrying, setRetrying] = useState(false);

  const at = lastSyncedAt(ops, times);
  const failure = openFailure(ops, times, fails);
  if (at === null && !failure) return null;
  if (show === "failure" && !failure) return null;
  if (show === "success" && (failure || at === null)) return null;

  if (failure) {
    const label = getOpMeta(failure.op)?.label ?? failure.op;
    const retry = async () => {
      setRetrying(true);
      try {
        // Loaded on demand so every PageShell does not pull in the engine.
        const { runPageSync } = await import("@/lib/sync-engine/single-sync");
        await runPageSync({
          title: label,
          steps: [{ op: failure.op, args: failure.args }],
          doneLine: `${label} updated`,
        });
      } catch {
        /* the sync sheet already shows the error; the line stays until a success */
      } finally {
        setRetrying(false);
      }
    };
    return (
      <p
        className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-danger-foreground ${className}`.trim()}
        title={friendlyErrorMessage(failure.message)}
      >
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {label} didn&apos;t refresh{at !== null ? ` · showing data from ${formatSyncAge(at, now.getTime())}` : ""}
        </span>
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="inline-flex items-center gap-1 rounded-md border border-border-ink px-1.5 py-0.5 font-bold hover:bg-danger-surface disabled:opacity-60 cursor-pointer"
        >
          {retrying ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : null}
          {retrying ? "Retrying…" : "Retry"}
        </button>
      </p>
    );
  }

  const stale = now.getTime() - at! > STALE_AFTER_MS;
  if (show === "success") {
    return (
      <p
        className={`mt-6 text-center font-mono text-xs ${stale ? "text-warning-foreground" : "text-text-muted"} ${className}`.trim()}
        title={`Last synced ${new Date(at!).toLocaleString()}`}
      >
        Last synced {formatSyncAge(at!, now.getTime())}
        {stale ? " · may be out of date" : ""}
      </p>
    );
  }
  return (
    <p
      className={`mt-1 inline-flex items-center gap-1.5 text-xs font-medium ${
        stale ? "text-warning-foreground" : "text-text-muted"
      } ${className}`.trim()}
      title={`Last synced ${new Date(at!).toLocaleString()}`}
    >
      <RefreshCw className="h-3 w-3" aria-hidden="true" />
      <span>
        Updated {formatSyncAge(at!, now.getTime())}
        {stale ? " · may be out of date" : ""}
      </span>
    </p>
  );
}
