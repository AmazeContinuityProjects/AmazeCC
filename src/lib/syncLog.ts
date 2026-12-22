/**
 * The last ten syncs, newest first: when, which sync, whether it worked, how
 * long it took and what it changed. Kept on the device only.
 */
import type { SyncChanges } from "@/lib/syncChanges";

export type SyncLogEntry = {
  id: string;
  at: number;
  title: string;
  ok: boolean;
  ms: number;
  changes: SyncChanges | null;
  error?: string;
};

const KEY = "amazecc.syncLog.v1";
const EVENT = "amazecc:sync-log";
export const SYNC_LOG_MAX = 10;

let cache: SyncLogEntry[] | null = null;
const EMPTY: SyncLogEntry[] = [];

function read(): SyncLogEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? (raw as SyncLogEntry[]).slice(0, SYNC_LOG_MAX) : [];
  } catch {
    return [];
  }
}

export function getSyncLog(): SyncLogEntry[] {
  if (typeof window === "undefined") return EMPTY;
  cache ??= read();
  return cache;
}

export function recordSyncLog(entry: Omit<SyncLogEntry, "id">): SyncLogEntry {
  const full: SyncLogEntry = { ...entry, id: `${entry.at}-${Math.random().toString(36).slice(2, 7)}` };
  if (typeof window === "undefined") return full;
  cache = [full, ...getSyncLog()].slice(0, SYNC_LOG_MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: the log is a convenience */
  }
  window.dispatchEvent(new Event(EVENT));
  return full;
}

export function clearSyncLog(): void {
  cache = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function subscribeSyncLog(cb: () => void): () => void {
  const onLocal = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, onLocal);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onLocal);
    window.removeEventListener("storage", onStorage);
  };
}
