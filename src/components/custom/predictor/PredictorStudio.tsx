"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { storage } from "@/lib/storage";
import { syncEngine } from "@/lib/sync-engine";
import { isAuthError } from "@/lib/sync-engine/errors";
import {
  appendSyncLine,
  closeSyncSession,
  openLoginSyncSession,
  openSyncSession,
} from "@/lib/sync-engine/sync-session";
import { PREDICTOR_PUBLIC_SEMESTER, poolClassStats, predictorSemesterForVtopId } from "@/lib/predictorSemester";
import {
  buildEnrolledCourses,
  type EnrolledCourseItem,
} from "@/components/custom/exams/marks-predictor/useCoursePredictionScope";
import { getCustomCourses, type CustomCourseMock } from "@/lib/marksPredictorStorage";
import { ToneBadge } from "../shared/primitives";
import { useClassStatSources } from "./useClassStatSources";

const MarksPredictorTab = dynamic(() => import("@/components/custom/exams/MarksPredictorTab"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading your predictor…</span>
    </div>
  ),
});

type StatsSource = "amazecc" | "unicc";

/** Per-subject stats source survives visits; it is a preference, not session state. */
const SOURCE_STORAGE_KEY = "amazecc_predictor_stats_source";

function readSourceMap(): Record<string, StatsSource> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SOURCE_STORAGE_KEY) ?? "null");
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
    window.localStorage.setItem(SOURCE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage blocked: the choice still applies this visit */
  }
}

/** The semester the stored marks belong to; settings is what the app writes. */
function readSemesterId(): string {
  try {
    const settings = storage.settings.get() as { currSemesterID?: string } | null;
    if (settings?.currSemesterID) return settings.currSemesterID;
  } catch {
    /* storage unavailable */
  }
  return PREDICTOR_PUBLIC_SEMESTER.vtopId;
}

const classIdOf = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toUpperCase();

/**
 * The signed-in predictor page.
 *
 * One full-width column and one subject list: the separate "sources" panel was
 * merged into the predictor, so each subject carries its own A/U choice and
 * predicts against that source's class statistics. Both sources' numbers for
 * the open subject stay visible on its page, so the choice is informed rather
 * than blind.
 *
 * Everything is read from the exact localStorage keys the main app writes
 * (`marks`, `marksStats`, `attendance`, settings), and a `storage` listener
 * keeps it live when the app syncs in another tab. Sync runs the app's own
 * engine ops (attendance + marks, then cohort stats) from this page.
 */
export default function PredictorStudio() {
  const [marksData, setMarksData] = useState<object>({});
  const [marksStats, setMarksStats] = useState<Record<string, unknown>>({});
  const [attendance, setAttendance] = useState<unknown[]>([]);
  const [customCourses, setCustomCourses] = useState<CustomCourseMock[]>([]);
  const [semesterId, setSemesterId] = useState<string>(PREDICTOR_PUBLIC_SEMESTER.vtopId);
  const [sourceByCourse, setSourceByCourse] = useState<Record<string, StatsSource>>({});
  const [isSyncing, setIsSyncing] = useState(false);

  const hydrate = useCallback(() => {
    setMarksData(storage.marks.get() ?? {});
    setMarksStats((storage.marksStats.get() as Record<string, unknown> | null) ?? {});
    setAttendance(storage.attendance.get()?.attendance ?? []);
    setCustomCourses(getCustomCourses());
    setSemesterId(readSemesterId());
  }, []);

  useEffect(() => {
    hydrate();
    setSourceByCourse(readSourceMap());
    const onStorage = () => hydrate();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hydrate]);

  const enrolledCourses: EnrolledCourseItem[] = useMemo(
    () => buildEnrolledCourses(marksData, attendance, customCourses),
    [marksData, attendance, customCourses],
  );

  /** Every class id the list can predict against, for the two servers. */
  const classIds = useMemo(() => {
    const ids = new Set<string>();
    for (const course of enrolledCourses) {
      for (const id of [course.theoryCourse?.classNbr, course.labCourse?.classNbr]) {
        const key = classIdOf(id);
        if (key) ids.add(key);
      }
    }
    return [...ids].sort();
  }, [enrolledCourses]);

  const { amazecc, unicc } = useClassStatSources(classIds, semesterId);

  /**
   * The stats the predictor reads: the app's own payload with each enrolled
   * class's overall figure overridden by its chosen source. Assessment-level
   * stats are untouched (UniCC has none; AmazeCC's stay as synced).
   */
  const mergedStats = useMemo(() => {
    const merged: Record<string, any> = { ...(marksStats as Record<string, any>) };
    for (const course of enrolledCourses) {
      const source = sourceByCourse[course.courseCode] ?? "amazecc";
      const byClass = source === "unicc" ? unicc.byClass : amazecc.byClass;
      for (const rawId of [course.theoryCourse?.classNbr, course.labCourse?.classNbr]) {
        const classId = classIdOf(rawId);
        const stat = classId ? byClass[classId] : undefined;
        if (!stat || stat.count <= 0) continue;
        merged[classId] = {
          ...(merged[classId] ?? {}),
          count: stat.count,
          mean: stat.mean,
          sd: stat.sd,
        };
      }
    }
    return merged;
  }, [marksStats, enrolledCourses, sourceByCourse, amazecc, unicc]);

  const sourceForCourse = useCallback(
    (course: EnrolledCourseItem): StatsSource => sourceByCourse[course.courseCode] ?? "amazecc",
    [sourceByCourse],
  );

  const handleSourceChange = useCallback((course: EnrolledCourseItem, source: StatsSource) => {
    setSourceByCourse((prev) => {
      const next = { ...prev, [course.courseCode]: source };
      writeSourceMap(next);
      return next;
    });
  }, []);

  /** Both servers' numbers for the open subject, so the A/U choice stays visible. */
  const courseSourceDetail = useCallback(
    (course: EnrolledCourseItem) => {
      const ids = [course.theoryCourse?.classNbr, course.labCourse?.classNbr].map(classIdOf).filter(Boolean);
      if (ids.length === 0) return null;
      const a = poolClassStats(ids.map((id) => amazecc.byClass[id]));
      const u = poolClassStats(ids.map((id) => unicc.byClass[id]));
      return (
        <div className="flex flex-wrap items-center gap-2 px-1 text-xs font-bold text-text-secondary dark:text-text-muted">
          <span>Class stats for this subject</span>
          <ToneBadge tone="indigo" size="sm">
            AmazeCC {a ? `μ ${a.mean.toFixed(1)} · n ${a.count}` : "no data"}
          </ToneBadge>
          <ToneBadge tone="violet" size="sm">
            UniCC {u ? `μ ${u.mean.toFixed(1)} · n ${u.count}` : "no data"}
          </ToneBadge>
        </div>
      );
    },
    [amazecc, unicc],
  );

  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    const semester = readSemesterId();
    try {
      openSyncSession("Grade Predictor Sync");
      const { attRes, marksRes } = await syncEngine.sync<any>("attendanceMarks", { semesterId: semester });
      if (attRes) storage.attendance.set(attRes);
      if (marksRes) storage.marks.set(marksRes);
      await syncEngine.sync("marksStats", { semesterId: semester }).catch(() => {
        appendSyncLine("Cohort statistics unavailable, keeping last synced records", "error");
      });
      closeSyncSession(1200, "success");
      hydrate();
    } catch (err) {
      if (isAuthError(err)) {
        openLoginSyncSession();
      } else {
        closeSyncSession(3000, "error");
      }
    } finally {
      setIsSyncing(false);
    }
  }, [hydrate, isSyncing]);

  const semester = predictorSemesterForVtopId(semesterId);

  return (
    <div className="w-full space-y-4 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-xl sm:text-2xl font-black font-outfit tracking-tight text-text-heading dark:text-white">
            Grade Predictor
          </h1>
          <ToneBadge tone="indigo">{semester.shortLabel}</ToneBadge>
        </div>
        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 text-primary-foreground font-bold px-5 py-2.5 text-sm shadow-xs transition-all cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? "Syncing…" : "Sync now"}
        </button>
      </div>

      <MarksPredictorTab
        marksData={marksData}
        marksStats={mergedStats}
        attendance={attendance}
        fullWidth
        sourceForCourse={sourceForCourse}
        onSourceChange={handleSourceChange}
        courseSourceDetail={courseSourceDetail}
      />
    </div>
  );
}
