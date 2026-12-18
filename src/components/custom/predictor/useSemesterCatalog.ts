"use client";

import { useCallback, useEffect, useState } from "react";
import { getFFCSSemester, parseReportRows, type FFCSSemesterId } from "@/lib/ffcsReports";
import { parseFastCSV } from "@/lib/fastCsv";
import { getAssetPath } from "@/lib/utils";
import { groupCatalogByCourse, type CourseGroup } from "@/lib/predictorSemester";

/**
 * The full course catalog of one semester, read from the shipped FFCS report.
 *
 * The report is one row per registration section (fall 2026-27: 2,362 rows
 * over 497 course codes), so the parsed catalog keeps both views: grouped
 * courses for the list, and the flat class-id list the stats fetcher chunks.
 *
 * Module-level promise cache: the landing and the studio both mount this for
 * the same semester within one visit, and the CSV is ~230 KB.
 */
export interface SemesterCatalog {
  ffcsId: FFCSSemesterId;
  courses: CourseGroup[];
  classIds: string[];
  sectionCount: number;
}

const catalogCache = new Map<string, Promise<SemesterCatalog>>();

async function loadCatalog(ffcsId: FFCSSemesterId): Promise<SemesterCatalog> {
  const semester = getFFCSSemester(ffcsId);
  const path = getAssetPath(semester.path);
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load the ${semester.label} course list (HTTP ${response.status}).`);
  }
  const text = await response.text();
  const courses = groupCatalogByCourse(parseReportRows(parseFastCSV(text)));
  if (courses.length === 0) {
    throw new Error(`No courses could be read from the ${semester.name}.`);
  }
  const classIds = courses.flatMap((course) => course.sections.map((section) => section.classId));
  return { ffcsId, courses, classIds, sectionCount: classIds.length };
}

export interface SemesterCatalogState {
  catalog: SemesterCatalog | null;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

export function useSemesterCatalog(ffcsId: FFCSSemesterId): SemesterCatalogState {
  const [catalog, setCatalog] = useState<SemesterCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let alive = true;
    setIsLoading(true);
    setError(null);

    let pending = catalogCache.get(ffcsId);
    if (!pending) {
      pending = loadCatalog(ffcsId);
      catalogCache.set(ffcsId, pending);
      pending.catch(() => catalogCache.delete(ffcsId));
    }

    pending
      .then((loaded) => {
        if (!alive) return;
        setCatalog(loaded);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : "Could not load the course list.");
        setIsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [ffcsId, revision]);

  const reload = useCallback(() => {
    catalogCache.delete(ffcsId);
    setRevision((value) => value + 1);
  }, [ffcsId]);

  return { catalog, isLoading, error, reload };
}
