"use client";

import { useState, useSyncExternalStore } from "react";
import { AlertCircle, CheckCircle2, ChevronRight, History } from "lucide-react";
import { SettingBox } from "../header/settings/SettingBox";
import WhatsNewSheet, { syncTimeLabel } from "./WhatsNewSheet";
import { clearSyncLog, getSyncLog, subscribeSyncLog, type SyncLogEntry } from "@/lib/syncLog";
import { summarizeChanges } from "@/lib/syncChanges";

const EMPTY: SyncLogEntry[] = [];

/** "4.2 s", "1 min 12 s". */
function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 100) / 10);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s - m * 60)} s`;
}

/** The last ten syncs: when, which, how long, and what each one changed. */
export default function SyncLogCard() {
  const log = useSyncExternalStore(subscribeSyncLog, getSyncLog, () => EMPTY);
  const [open, setOpen] = useState<SyncLogEntry | null>(null);

  return (
    <SettingBox name="Past syncs" icon={History} tone="violet">
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
        <p className="text-sm text-text-muted">
          {log.length > 0 ? "Newest first. Tap one to see what changed." : "No syncs yet on this device."}
        </p>
        {log.length > 0 ? (
          <button
            type="button"
            onClick={clearSyncLog}
            className="min-h-11 shrink-0 rounded-[10px] px-2 text-sm font-semibold text-text-muted hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
          >
            Clear
          </button>
        ) : null}
      </div>

      {log.length === 0 ? null : (
        <ul className="divide-y divide-border-muted">
          {log.map((entry) => {
            const summary = entry.ok ? summarizeChanges(entry.changes) || "Done" : entry.error || "Sync failed";
            const hasDetail = entry.ok && !!entry.changes;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => hasDetail && setOpen(entry)}
                  disabled={!hasDetail}
                  className="flex w-full items-center gap-3 bg-surface px-4 py-3 text-left enabled:cursor-pointer enabled:hover:bg-surface-hover"
                >
                  {entry.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success-foreground" aria-label="Worked" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-danger-foreground" aria-label="Failed" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-base font-bold text-text-heading">{entry.title}</span>
                      <span className="shrink-0 font-mono text-xs text-text-muted">{syncTimeLabel(entry.at)}</span>
                    </span>
                    <span
                      className={`block truncate text-sm ${entry.ok ? "text-text-muted" : "text-danger-foreground"}`}
                    >
                      {summary} · {duration(entry.ms)}
                    </span>
                  </span>
                  {hasDetail ? <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open ? (
        <WhatsNewSheet title={open.title} at={open.at} changes={open.changes} onClose={() => setOpen(null)} />
      ) : null}
    </SettingBox>
  );
}
