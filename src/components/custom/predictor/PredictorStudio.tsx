"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import { storage } from "@/lib/storage";
import { syncEngine } from "@/lib/sync-engine";
import { isAuthError } from "@/lib/sync-engine/errors";
import {
  appendSyncLine,
  closeSyncSession,
  openLoginSyncSession,
  openSyncSession,
} from "@/lib/sync-engine/sync-session";
import {
  PREDICTOR_PUBLIC_SEMESTER,
  pickSourceBySample,
  poolClassStats,
  type StatsSource,
} from "@/lib/predictorSemester";
import {
  buildEnrolledCourses,
  type EnrolledCourseItem,
} from "@/components/custom/exams/marks-predictor/useCoursePredictionScope";
import { getCustomCourses, type CustomCourseMock } from "@/lib/marksPredictorStorage";
import { IconButton, ToneBadge } from "../shared/primitives";
import { useClassStatSources } from "./useClassStatSources";

const MarksPredictorTab = dynamic(() => import("@/components/custom/exams/MarksPredictorTab"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading your predictor…</span>
    </div>
  ),
});

type SourceChoice = StatsSource | "auto";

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
export default function PredictorStudio({ onSignOut }: { onSignOut?: () => void }) {
  const [marksData, setMarksData] = useState<object>({});
  const [marksStats, setMarksStats] = useState<Record<string, unknown>>({});
  const [attendance, setAttendance] = useState<unknown[]>([]);
  const [customCourses, setCustomCourses] = useState<CustomCourseMock[]>([]);
  const [semesterId, setSemesterId] = useState<string>(PREDICTOR_PUBLIC_SEMESTER.vtopId);
  const [sourceByCourse, setSourceByCourse] = useState<Record<string, StatsSource>>({});
  const [isSyncing, setIsSyncing] = useState(false);
  /** The open subject, read once from the URL (`?course=CODE`). */
  const [initialCourseCode] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return new URLSearchParams(window.location.search).get("course") ?? undefined;
  });

  // Keep the URL in step with the list/course view: a refresh or a shared link
  // reopens the same subject, and closing it cleans the parameter up.
  const handleViewChange = useCallback((view: { mode: "list" | "course"; courseCode: string }) => {
    const url = new URL(window.location.href);
    if (view.mode === "course" && view.courseCode) url.searchParams.set("course", view.courseCode);
    else url.searchParams.delete("course");
    window.history.replaceState(null, "", url);
  }, []);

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

  /** One subject's pooled statistics from one server. */
  const pooledFor = useCallback(
    (course: EnrolledCourseItem, source: StatsSource) => {
      const byClass = source === "unicc" ? unicc.byClass : amazecc.byClass;
      const ids = [course.theoryCourse?.classNbr, course.labCourse?.classNbr].map(classIdOf).filter(Boolean);
      return poolClassStats(ids.map((id) => byClass[id]));
    },
    [amazecc, unicc],
  );

  /**
   * The source a subject reads: the reader's explicit choice, else whichever
   * server has the larger sample. The row chip shows this resolved answer, so
   * the automatic mode is never invisible.
   */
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

  /**
   * The stats the predictor reads: the app's own payload with each enrolled
   * class's overall figure overridden by its resolved source. Assessment-level
   * stats are untouched (UniCC has none; AmazeCC's stay as synced).
   */
  const mergedStats = useMemo(() => {
    const merged: Record<string, any> = { ...(marksStats as Record<string, any>) };
    for (const course of enrolledCourses) {
      const byClass = sourceForCourse(course) === "unicc" ? unicc.byClass : amazecc.byClass;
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
  }, [marksStats, enrolledCourses, sourceForCourse, amazecc, unicc]);

  const handleSourceChange = useCallback((course: EnrolledCourseItem, source: SourceChoice) => {
    setSourceByCourse((prev) => {
      const next = { ...prev };
      if (source === "auto") delete next[course.courseCode];
      else next[course.courseCode] = source;
      writeSourceMap(next);
      return next;
    });
  }, []);

  /** Both servers' numbers for the open subject, so the A/U choice stays visible. */
  const courseSourceDetail = useCallback(
    (course: EnrolledCourseItem) => {
      const hasIds = [course.theoryCourse?.classNbr, course.labCourse?.classNbr].some((id) => classIdOf(id));
      if (!hasIds) return null;
      const a = pooledFor(course, "amazecc");
      const u = pooledFor(course, "unicc");
      // Two pills, no label: they join the header's own wrapping row so the
      // whole line block stays two rows on a phone, not three.
      return (
        <>
          <ToneBadge tone="indigo" size="sm">
            AmazeCC {a ? `μ ${a.mean.toFixed(1)} · n ${a.count}` : "no data"}
          </ToneBadge>
          <ToneBadge tone="violet" size="sm">
            UniCC {u ? `μ ${u.mean.toFixed(1)} · n ${u.count}` : "no data"}
          </ToneBadge>
        </>
      );
    },
    [pooledFor],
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

  // The page header is the predictor's own; Sync and Sign out ride its action
  // row as square controls instead of a second full-width title row above it.
  const syncAction = (
    <>
      <IconButton
        className="relative hit-expand"
        onClick={handleSync}
        title={isSyncing ? "Syncing marks and stats…" : "Sync marks and stats"}
        disabled={isSyncing}
      >
        <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
      </IconButton>
      {onSignOut ? (
        <IconButton className="relative hit-expand" onClick={onSignOut} title="Sign out">
          <LogOut className="w-4 h-4" />
        </IconButton>
      ) : null}
    </>
  );

  return (
    <div className="w-full pb-12">
      <MarksPredictorTab
        marksData={marksData}
        marksStats={mergedStats}
        attendance={attendance}
        fullWidth
        standaloneLogo
        sourceForCourse={sourceForCourse}
        isSourceAuto={isSourceAuto}
        onSourceChange={handleSourceChange}
        courseSourceDetail={courseSourceDetail}
        headerActionsExtra={syncAction}
        initialCourseCode={initialCourseCode}
        onViewChange={handleViewChange}
      />
    </div>
  );
}
