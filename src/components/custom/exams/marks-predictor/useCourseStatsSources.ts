"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { pickSourceBySample, poolClassStats, type ClassStatEntry, type StatsSource } from "@/lib/predictorSemester";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";
import { useClassStatSources } from "./useClassStatSources";

/**
 * Per-subject statistics source for the predictor, shared by every surface
 * that mounts `MarksPredictorTab` (the app's Tools tab and the standalone
 * /predictor route).
 *
 * Each subject resolves its source as: the reader's explicit choice, else
 * whichever server has the larger pooled sample (AmazeCC on a tie). Manual
 * picks persist per course code; `resetSources` returns everything to Auto.
 *
 * The resolved statistics are merged over the app's own payload by class id,
 * overriding only `count` / `mean` / `sd` - assessment-level statistics from
 * AmazeCC stay as synced.
 */
export type SourceChoice = StatsSource | "auto";

/** Per-subject stats source survives visits; it is a preference, not session state. */
const SOURCE_STORAGE_KEY = "amazecc_predictor_stats_source";

export function readSourceMap(): Record<string, StatsSource> {
  try {
    // The global, read lazily: the same access pattern as marksPredictorStorage,
    // and it is what tests can stub.
    const parsed = JSON.parse(localStorage.getItem(SOURCE_STORAGE_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return {};
    const map: Record<string, StatsSource> = {};
    for (const [code, source] of Object.entries(parsed)) {
      if (source === "amazecc" || source === "unicc") map[code] = source;
    }
    return map;
  } catch {
    return {};
  }
}

function writeSourceMap(map: Record<string, StatsSource>): void {
  try {
    localStorage.setItem(SOURCE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage blocked: the choice still applies this visit */
  }
}

const classIdOf = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toUpperCase();

/**
 * One class's cohort statistics in the raw (unremapped) or remapped shape
 * callers feed in — the spread only ever preserves entries, and the override
 * below writes `count` / `mean` / `sd` flat either way.
 */
export type BaseStatsEntry = ClassStatEntry & Record<string, unknown>;
export type BaseStats = Record<string, BaseStatsEntry>;

export function useCourseStatsSources(
  courses: readonly EnrolledCourseItem[],
  baseStats: BaseStats,
  semesterId: string,
) {
  const [sourceByCourse, setSourceByCourse] = useState<Record<string, StatsSource>>({});

  useEffect(() => {
    setSourceByCourse(readSourceMap());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SOURCE_STORAGE_KEY) setSourceByCourse(readSourceMap());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /** Every class id the list can predict against, for the two servers. */
  const classIds = useMemo(() => {
    const ids = new Set<string>();
    for (const course of courses) {
      for (const id of [course.theoryCourse?.classNbr, course.labCourse?.classNbr]) {
        const key = classIdOf(id);
        if (key) ids.add(key);
      }
    }
    return [...ids].sort();
  }, [courses]);

  const { amazecc, unicc } = useClassStatSources(classIds, semesterId);

  /** One subject's pooled statistics from one server. */
  const pooledFor = useCallback(
    (course: EnrolledCourseItem, source: StatsSource) => {
      const byClass = source === "unicc" ? unicc.byClass : amazecc.byClass;
      const ids = [course.theoryCourse?.classNbr, course.labCourse?.classNbr].map(classIdOf).filter(Boolean);
      return poolClassStats(ids.map((id) => byClass[id]));
    },
    [amazecc, unicc],
  );

  const sourceForCourse = useCallback(
    (course: EnrolledCourseItem): StatsSource =>
      sourceByCourse[course.courseCode] ?? pickSourceBySample(pooledFor(course, "amazecc"), pooledFor(course, "unicc")),
    [sourceByCourse, pooledFor],
  );

  /** True while the subject is following the largest sample rather than a choice. */
  const isSourceAuto = useCallback(
    (course: EnrolledCourseItem) => !sourceByCourse[course.courseCode],
    [sourceByCourse],
  );

  const mergedStats = useMemo(() => {
    const merged: BaseStats = { ...baseStats };
    for (const course of courses) {
      const byClass = sourceForCourse(course) === "unicc" ? unicc.byClass : amazecc.byClass;
      for (const rawId of [course.theoryCourse?.classNbr, course.labCourse?.classNbr]) {
        const classId = classIdOf(rawId);
        const stat = classId ? byClass[classId] : undefined;
        if (!stat || stat.count <= 0) continue;
        merged[classId] = { ...(merged[classId] ?? {}), count: stat.count, mean: stat.mean, sd: stat.sd };
      }
    }
    return merged;
  }, [baseStats, courses, sourceForCourse, amazecc, unicc]);

  const handleSourceChange = useCallback((course: EnrolledCourseItem, source: SourceChoice) => {
    setSourceByCourse((prev) => {
      const next = { ...prev };
      if (source === "auto") delete next[course.courseCode];
      else next[course.courseCode] = source;
      writeSourceMap(next);
      return next;
    });
  }, []);

  /** "Auto for all": forget every manual pick in one go. */
  const resetSources = useCallback(() => {
    setSourceByCourse({});
    writeSourceMap({});
  }, []);

  /** Both servers' numbers for one subject, as pills for its header. */
  const sourceDetailFor = useCallback(
    (course: EnrolledCourseItem) => {
      const hasIds = [course.theoryCourse?.classNbr, course.labCourse?.classNbr].some((id) => classIdOf(id));
      if (!hasIds) return null;
      return {
        amazecc: pooledFor(course, "amazecc"),
        unicc: pooledFor(course, "unicc"),
      };
    },
    [pooledFor],
  );

  return {
    sourceForCourse,
    isSourceAuto,
    handleSourceChange,
    resetSources,
    sourceDetailFor,
    mergedStats,
    hasManualSource: Object.keys(sourceByCourse).length > 0,
  };
}
