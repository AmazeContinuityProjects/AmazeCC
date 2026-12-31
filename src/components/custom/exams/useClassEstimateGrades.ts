"use client";

import { useEffect, useMemo, useState } from "react";
import { API_BASE } from "@/lib/workerBase";
import { getDataPoints, getFinalMark, predictGrade, type ClassStats, type FinalMark } from "@/lib/gradePrediction";
import type { CourseItem } from "@/types/data/marks";

const normalizeCourseCode = (courseCode?: string) => courseCode?.slice(0, 8) ?? "";

export type CourseEstimate = {
  /** The grade the class statistics suggest, or null when they cannot decide. */
  grade: string | null;
  /** The course's final mark out of 100, when the marks are complete. */
  mark: number;
  /** Class data points the estimate was read from. */
  dataPoints: number;
  /** True while the class statistics are still loading. */
  loading: boolean;
};

/** Final marks per normalized course code, from the marks payload. */
export const getFinalMarksByCode = (marks: CourseItem[] = []): Record<string, FinalMark> => {
  const components: Record<string, CourseItem[]> = {};
  marks.forEach((course) => {
    (components[normalizeCourseCode(course.courseCode)] ??= []).push(course);
  });

  const finalMarks: Record<string, FinalMark> = {};
  Object.entries(components).forEach(([code, courses]) => {
    const finalMark = getFinalMark(courses);
    if (finalMark) finalMarks[code] = finalMark;
  });
  return finalMarks;
};

/**
 * The estimated grade for every course whose marks are complete.
 *
 * Mirrors the CGPA predictor's pre-fill: a course with a final mark is compared
 * against its class statistics, and the grade whose lower bound the final mark
 * reaches is pre-selected for the reader. Manual and published choices still
 * win; this only fills the gap.
 */
export function useClassEstimateGrades(marks: CourseItem[] = []) {
  const finalMarks = useMemo(() => getFinalMarksByCode(marks), [marks]);
  const classIds = useMemo(() => [...new Set(Object.values(finalMarks).map((m) => m.classNbr))], [finalMarks]);
  // undefined = still loading, null = no statistics available for the class
  const [classStats, setClassStats] = useState<Record<string, ClassStats | null>>({});

  useEffect(() => {
    if (classIds.length === 0) return;
    const controller = new AbortController();

    classIds.forEach(async (classId) => {
      let stats: ClassStats | null = null;
      try {
        const response = await fetch(`${API_BASE}/api/attendance/marks?classId=${encodeURIComponent(classId)}`, {
          signal: controller.signal,
        });
        if (response.ok) stats = (await response.json()) as ClassStats;
      } catch (error) {
        if (!controller.signal.aborted) console.error("Error fetching class statistics:", error);
      }
      if (!controller.signal.aborted) setClassStats((prev) => ({ ...prev, [classId]: stats }));
    });

    return () => controller.abort();
    // classIds is a useMemo result, so its identity changes exactly when the
    // underlying final marks change.
  }, [classIds]);

  const estimates = useMemo(() => {
    const out: Record<string, CourseEstimate> = {};
    Object.entries(finalMarks).forEach(([code, finalMark]) => {
      const stats = classStats[finalMark.classNbr];
      out[code] = {
        grade: predictGrade(finalMark.mark, stats),
        mark: finalMark.mark,
        dataPoints: getDataPoints(stats),
        loading: stats === undefined,
      };
    });
    return out;
  }, [finalMarks, classStats]);

  return { estimates };
}
