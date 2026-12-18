"use client";

import { useCallback, useEffect, useState } from "react";
import { chunkClassIds, poolClassStats, type ClassStatEntry } from "@/lib/predictorSemester";
import { UNICC_API_URL } from "@/lib/unicc-fallback";

/**
 * Cohort statistics for one student's classes, read from both servers.
 *
 * - **AmazeCC**: the public batch endpoint (`/marks/stats`, 100 class ids per
 *   request) served by the cache worker in front of AmazeCC-API.
 * - **UniCC**: its own class-data store, one class at a time
 *   (`GET /api/attendance/marks?classId=` → `{mean, variance, sd, count}`).
 *
 * Both run in parallel and settle independently: one server being down must
 * not blank the other's column. A class nobody synced is simply absent, never
 * a zero row.
 */
const workerBase = (process.env.NEXT_PUBLIC_WORKER_BASE || "https://cache.amazecc.com").replace(/\/+$/, "");
const MAX_UNICC_IN_FLIGHT = 4;
const REQUEST_TIMEOUT_MS = 8_000;

/**
 * The run's abort signal plus a per-request timeout.
 *
 * Without the timeout one hanging third-party request kept the whole panel in
 * "syncing" forever (Promise.allSettled waits on a fetch that never settles).
 */
function requestSignal(runSignal: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  return typeof AbortSignal.any === "function" ? AbortSignal.any([runSignal, timeout]) : runSignal;
}

export interface SourceState {
  byClass: Record<string, ClassStatEntry>;
  /** Classes the source answered with count > 0. */
  answered: number;
  /** Classes the source was asked about. */
  requested: number;
  /** Classes that failed to load (network / non-OK), for an honest retry hint. */
  failed: number;
}

const emptySource = (requested: number): SourceState => ({
  byClass: {},
  answered: 0,
  requested,
  failed: 0,
});

export interface ClassStatSourcesState {
  amazecc: SourceState;
  unicc: SourceState;
  isLoading: boolean;
  refresh: () => void;
}

export function useClassStatSources(classIds: readonly string[], semesterId: string): ClassStatSourcesState {
  const [amazecc, setAmazecc] = useState<SourceState>(() => emptySource(classIds.length));
  const [unicc, setUnicc] = useState<SourceState>(() => emptySource(classIds.length));
  const [isLoading, setIsLoading] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (classIds.length === 0) {
      setAmazecc(emptySource(0));
      setUnicc(emptySource(0));
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let alive = true;
    setIsLoading(true);
    setAmazecc(emptySource(classIds.length));
    setUnicc(emptySource(classIds.length));

    const countAnswered = (byClass: Record<string, ClassStatEntry>) =>
      Object.values(byClass).filter((entry) => entry.count > 0).length;

    const loadAmazecc = async () => {
      const byClass: Record<string, ClassStatEntry> = {};
      let failed = 0;
      for (const chunk of chunkClassIds(classIds)) {
        try {
          const url = new URL(`${workerBase}/marks/stats`);
          url.searchParams.set("classIds", chunk.join(","));
          url.searchParams.set("semesterId", semesterId);
          const response = await fetch(url.toString(), { signal: requestSignal(controller.signal) });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const payload = (await response.json()) as {
            success?: boolean;
            stats?: Record<string, ClassStatEntry>;
          };
          if (!payload?.success || !payload.stats) throw new Error("Unexpected stats payload.");
          Object.assign(byClass, payload.stats);
        } catch {
          if (!alive) return;
          failed += chunk.length;
        }
        if (!alive) return;
        setAmazecc((prev) => ({ ...prev, byClass: { ...byClass }, answered: countAnswered(byClass), failed }));
      }
    };

    const loadUnicc = async () => {
      const byClass: Record<string, ClassStatEntry> = {};
      let failed = 0;
      let cursor = 0;
      const worker = async () => {
        while (alive && cursor < classIds.length) {
          const classId = classIds[cursor++];
          try {
            const url = `${UNICC_API_URL}/api/attendance/marks?classId=${encodeURIComponent(classId)}`;
            const response = await fetch(url, { signal: requestSignal(controller.signal) });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const payload = (await response.json()) as Partial<ClassStatEntry>;
            const count = Number(payload.count);
            const mean = Number(payload.mean);
            const sd = Number(payload.sd);
            if (Number.isFinite(count) && Number.isFinite(mean) && Number.isFinite(sd)) {
              byClass[classId] = { count, mean, sd };
            }
          } catch {
            if (!alive) return;
            failed += 1;
          }
          if (!alive) return;
          setUnicc({ byClass: { ...byClass }, answered: countAnswered(byClass), requested: classIds.length, failed });
        }
      };
      await Promise.all(Array.from({ length: Math.min(MAX_UNICC_IN_FLIGHT, classIds.length) }, () => worker()));
    };

    void Promise.allSettled([loadAmazecc(), loadUnicc()]).then(() => {
      if (alive) setIsLoading(false);
    });

    return () => {
      alive = false;
      controller.abort();
    };
    // classIds is memoised by the caller on its storage payloads.
  }, [classIds, semesterId, revision]);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  return { amazecc, unicc, isLoading, refresh };
}

/** Pooled μ/σ/n for a source's answered classes, or null when nothing synced. */
export function pooledSourceStats(source: SourceState) {
  return poolClassStats(Object.values(source.byClass));
}
