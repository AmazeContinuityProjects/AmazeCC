"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { storage } from "@/lib/storage";
import { chunkCacheKey, type ClassStatEntry } from "@/lib/predictorSemester";

/**
 * Cohort statistics for a semester's class ids, fetched in stable 100-id
 * chunks from the public cache worker.
 *
 * Three shields keep this from being a request storm:
 *  - chunks are sorted at build time, so the URL (and the worker's KV key) is
 *    identical for every visitor;
 *  - a chunk is cached in sessionStorage for the same 3h the edge caches it;
 *  - at most two chunks are in flight, and a failed chunk is not retried in a
 *    loop (the upstream is rate-limited; the reader gets a Retry control).
 *
 * The student's own `marksStats` from the main app's localStorage seeds the
 * map first: localStorage is the shared context between this page and the app,
 * and a class the app already synced costs no request here.
 */
const CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const MAX_IN_FLIGHT = 2;

const workerBase = (process.env.NEXT_PUBLIC_WORKER_BASE || "https://cache.amazecc.com").replace(/\/+$/, "");

interface StoredChunk {
  at: number;
  byClass: Record<string, ClassStatEntry>;
}

function readCachedChunk(semesterId: string, chunk: readonly string[]): Record<string, ClassStatEntry> | null {
  try {
    const raw = window.sessionStorage.getItem(chunkCacheKey(semesterId, chunk));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredChunk;
    if (!parsed || Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed.byClass;
  } catch {
    return null;
  }
}

function writeCachedChunk(semesterId: string, chunk: readonly string[], byClass: Record<string, ClassStatEntry>): void {
  try {
    window.sessionStorage.setItem(
      chunkCacheKey(semesterId, chunk),
      JSON.stringify({ at: Date.now(), byClass } satisfies StoredChunk),
    );
  } catch {
    /* quota exceeded: the fetch still counts, it just will not be reused */
  }
}

async function fetchChunk(
  semesterId: string,
  chunk: readonly string[],
  signal: AbortSignal,
): Promise<Record<string, ClassStatEntry>> {
  const url = new URL(`${workerBase}/marks/stats`);
  url.searchParams.set("classIds", chunk.join(","));
  url.searchParams.set("semesterId", semesterId);
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = (await response.json()) as { success?: boolean; stats?: Record<string, ClassStatEntry> };
  if (!payload?.success || !payload.stats || typeof payload.stats !== "object") {
    throw new Error("Unexpected stats payload.");
  }
  return payload.stats;
}

/** What the main app stored for a class: the remapped `overall`, or a flat row. */
function readStoredStats(): Record<string, ClassStatEntry> {
  const seeded: Record<string, ClassStatEntry> = {};
  const local = storage.marksStats.get() as Record<string, unknown> | null;
  if (!local) return seeded;
  for (const [classId, value] of Object.entries(local)) {
    const entry = ((value as { overall?: unknown })?.overall ?? value) as Partial<ClassStatEntry> | null;
    if (!entry) continue;
    const count = Number(entry.count);
    const mean = Number(entry.mean);
    const sd = Number(entry.sd);
    if (!Number.isFinite(count) || !Number.isFinite(mean) || !Number.isFinite(sd)) continue;
    seeded[classId.toUpperCase()] = { count, mean, sd };
  }
  return seeded;
}

export interface SemesterStatsState {
  byClass: Record<string, ClassStatEntry>;
  /** Chunks resolved so far (cached + fetched + seeded is not counted). */
  doneChunks: number;
  totalChunks: number;
  isFetching: boolean;
  failedChunks: number;
  retry: () => void;
}

export function useSemesterStats(chunks: readonly string[][], semesterId: string): SemesterStatsState {
  const [byClass, setByClass] = useState<Record<string, ClassStatEntry>>({});
  const [doneChunks, setDoneChunks] = useState(0);
  const [failedChunks, setFailedChunks] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const [revision, setRevision] = useState(0);
  const chunksRef = useRef(chunks);
  chunksRef.current = chunks;

  // Reset per semester, then seed from what the main app already synced.
  useEffect(() => {
    setByClass(readStoredStats());
    setDoneChunks(0);
    setFailedChunks(0);

    // The app writes marksStats from another tab; localStorage is the shared
    // context, so follow it live instead of only reading at mount.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "marksStats") return;
      setByClass((prev) => ({ ...readStoredStats(), ...prev }));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [semesterId]);

  useEffect(() => {
    if (chunks.length === 0) return;
    const controller = new AbortController();
    let alive = true;

    const cached: Record<string, ClassStatEntry> = {};
    const pending: string[][] = [];
    for (const chunk of chunks) {
      const hit = readCachedChunk(semesterId, chunk);
      if (hit) Object.assign(cached, hit);
      else pending.push(chunk);
    }
    if (Object.keys(cached).length > 0) {
      setByClass((prev) => ({ ...cached, ...prev }));
    }

    setIsFetching(pending.length > 0);
    setFailedChunks(0);
    let resolved = chunks.length - pending.length;
    setDoneChunks(resolved);

    let cursor = 0;
    let failures = 0;
    const worker = async () => {
      while (alive && cursor < pending.length) {
        const chunk = pending[cursor++];
        try {
          const stats = await fetchChunk(semesterId, chunk, controller.signal);
          writeCachedChunk(semesterId, chunk, stats);
          if (!alive) return;
          setByClass((prev) => ({ ...prev, ...stats }));
          resolved += 1;
          setDoneChunks(resolved);
        } catch {
          if (!alive) return;
          failures += 1;
          setFailedChunks(failures);
        }
      }
    };

    void Promise.all(Array.from({ length: Math.min(MAX_IN_FLIGHT, pending.length) }, () => worker())).then(() => {
      if (alive) setIsFetching(false);
    });

    return () => {
      alive = false;
      controller.abort();
    };
    // `chunks` is memoised by the caller on the catalog, so it is stable.
  }, [chunks, semesterId, revision]);

  const retry = useCallback(() => {
    // Forget this semester's cached chunks so failed ones re-request; the
    // effect refills everything from the network/cache again.
    for (const chunk of chunksRef.current) {
      try {
        window.sessionStorage.removeItem(chunkCacheKey(semesterId, chunk));
      } catch {
        /* storage unavailable */
      }
    }
    setRevision((value) => value + 1);
  }, [semesterId]);

  return useMemo(
    () => ({
      byClass,
      doneChunks,
      totalChunks: chunks.length,
      isFetching,
      failedChunks,
      retry,
    }),
    [byClass, doneChunks, chunks.length, isFetching, failedChunks, retry],
  );
}
