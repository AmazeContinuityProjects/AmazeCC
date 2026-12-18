"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, LogOut, RefreshCw, Sparkles } from "lucide-react";
import { request } from "@/lib/sync-engine/request-layer";
import { isAuthError } from "@/lib/sync-engine/errors";
import {
  appendSyncLine,
  closeSyncSession,
  openLoginSyncSession,
  openSyncSession,
  useSyncSession,
} from "@/lib/sync-engine/sync-session";
import { storage } from "@/lib/storage";
import { predictorData } from "@/lib/predictorData";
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
import { EmptyPanel, GhostButton, IconButton, ToneBadge } from "../shared/primitives";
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

const classIdOf = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toUpperCase();

/** The semester this page is pinned to; independent of the app's selection. */
const SEMESTER = PREDICTOR_PUBLIC_SEMESTER;

/**
 * The signed-in predictor page.
 *
 * It is pinned to one semester (Fall 2026-27) and owns its data: marks and
 * attendance live under the predictor's own localStorage namespace
 * (`predictorData`), never the app's `marks` / `attendance` keys, so syncing
 * here cannot overwrite whatever semester the main app has selected. When the
 * namespace is empty the page asks for a sync instead of pretending to have
 * courses.
 *
 * Per subject, the statistics source is Auto by default: whichever server
 * (AmazeCC or UniCC) has the larger sample. A manual pick persists, and the
 * Courses header offers one button to return every subject to Auto.
 */
export default function PredictorStudio({ onSignOut }: { onSignOut?: () => void }) {
  const [marksData, setMarksData] = useState<object>({});
  const [attendance, setAttendance] = useState<unknown[]>([]);
  const [customCourses, setCustomCourses] = useState<CustomCourseMock[]>([]);
  const [hasData, setHasData] = useState(false);
  const [sourceByCourse, setSourceByCourse] = useState<Record<string, StatsSource>>({});
  const [isSyncing, setIsSyncing] = useState(false);
  const syncSession = useSyncSession();
  /** A Fall sync that hit the auth gate, waiting for the sign-in sheet. */
  const [awaitingLogin, setAwaitingLogin] = useState(false);
  /** The stored session's timestamp when the sheet opened, to tell a real
   *  sign-in from a dismissed sheet. */
  const sessionBeforeLogin = useRef(0);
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
    const marks = predictorData.marks.get(SEMESTER.vtopId);
    const att = predictorData.attendance.get(SEMESTER.vtopId);
    setMarksData(marks ?? {});
    setAttendance(att?.attendance ?? []);
    setCustomCourses(getCustomCourses());
    setHasData(predictorData.has(SEMESTER.vtopId));
  }, []);

  useEffect(() => {
    hydrate();
    setSourceByCourse(readSourceMap());

    // Another tab may sync or change a source; predictor keys are the shared
    // context this page owns, and the source map is the one other key it reads.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && !predictorData.owns(event.key) && event.key !== SOURCE_STORAGE_KEY) return;
      hydrate();
      setSourceByCourse(readSourceMap());
    };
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

  const { amazecc, unicc } = useClassStatSources(classIds, SEMESTER.vtopId);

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
   * The stats the predictor reads: each enrolled class's overall figure from
   * its resolved source. Assessment-level stats are untouched (UniCC has none;
   * AmazeCC's stay as synced).
   */
  const mergedStats = useMemo(() => {
    const merged: Record<string, any> = {};
    for (const course of enrolledCourses) {
      const byClass = sourceForCourse(course) === "unicc" ? unicc.byClass : amazecc.byClass;
      for (const rawId of [course.theoryCourse?.classNbr, course.labCourse?.classNbr]) {
        const classId = classIdOf(rawId);
        const stat = classId ? byClass[classId] : undefined;
        if (!stat || stat.count <= 0) continue;
        merged[classId] = { count: stat.count, mean: stat.mean, sd: stat.sd };
      }
    }
    return merged;
  }, [enrolledCourses, sourceForCourse, amazecc, unicc]);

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
  const handleResetSources = useCallback(() => {
    setSourceByCourse({});
    writeSourceMap({});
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

  /**
   * Sync the pinned semester's VTOP data into the predictor's own namespace.
   *
   * Deliberately the request layer directly, not the `attendanceMarks` engine
   * op: that op persists into the app's `marks` / `attendance` keys and would
   * replace the student's selected semester with Fall data.
   */
  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      openSyncSession(`${SEMESTER.label} Sync`);
      appendSyncLine(`Fetching ${SEMESTER.label} attendance & marks…`, "loading");
      const data = await request(
        "attendance",
        { semesterId: SEMESTER.vtopId },
        { auth: "vtop", retry: { max: 1 }, timeoutMs: 60_000 },
      );
      if (!data?.attRes || !data?.marksRes) {
        throw new Error("VTOP returned no marks for this semester.");
      }
      predictorData.attendance.set(SEMESTER.vtopId, data.attRes);
      predictorData.marks.set(SEMESTER.vtopId, data.marksRes);
      appendSyncLine(`Saved ${data.marksRes?.courses?.length ?? 0} courses to the predictor's own data.`, "success");
      closeSyncSession(1200, "success");
      hydrate();
    } catch (err) {
      if (isAuthError(err)) {
        sessionBeforeLogin.current = storage.vtopSession.get()?.fetchedAt ?? 0;
        setAwaitingLogin(true);
        openLoginSyncSession();
      } else {
        appendSyncLine(err instanceof Error ? err.message : String(err), "error");
        closeSyncSession(3000, "error");
      }
    } finally {
      setIsSyncing(false);
    }
  }, [hydrate, isSyncing]);

  // The sign-in sheet resolves the auth gate, but it syncs the app's own
  // semester. Once it closes, retry the Fall fetch if it actually produced a
  // session (a dismissed sheet must not loop back into the auth error).
  useEffect(() => {
    if (!awaitingLogin || syncSession.open) return;
    setAwaitingLogin(false);
    const fetchedAt = storage.vtopSession.get()?.fetchedAt ?? 0;
    if (fetchedAt > sessionBeforeLogin.current) void handleSync();
  }, [awaitingLogin, syncSession.open, handleSync]);

  // The page header is the predictor's own; Sync and Sign out ride its action
  // row as square controls instead of a second full-width title row above it.
  const syncAction = (
    <>
      <IconButton
        className="relative hit-expand"
        onClick={handleSync}
        title={isSyncing ? "Syncing Fall data…" : `Sync ${SEMESTER.shortLabel} data`}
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

  const hasManualSource = Object.keys(sourceByCourse).length > 0;
  const autoForAll = hasManualSource ? (
    <GhostButton onClick={handleResetSources} title="Let every subject pick the server with the larger sample">
      <Sparkles className="w-3.5 h-3.5" />
      Auto for all
    </GhostButton>
  ) : undefined;

  // The list is Fall-only by construction (its own storage namespace); say so
  // so nobody reads it as the app's currently selected semester.
  const semesterNotice = (
    <div className="flex flex-wrap items-center gap-2 px-1">
      <ToneBadge tone="indigo">{SEMESTER.shortLabel} only</ToneBadge>
      <span className="text-xs font-medium text-text-secondary dark:text-text-muted">
        Showing {SEMESTER.vtopId}. Your app&apos;s selected semester is not read here.
      </span>
    </div>
  );

  const banner = hasData ? undefined : (
    <EmptyPanel
      icon={<GraduationCap className="w-7 h-7" />}
      title={`No ${SEMESTER.label} data yet`}
      description={`Sync your Fall attendance and marks to open the predictor. They are stored under the predictor's own key, so your current semester in the app is untouched.`}
      action={
        <GhostButton onClick={handleSync} title={`Sync ${SEMESTER.label} data`}>
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          Sync Fall data
        </GhostButton>
      }
    />
  );

  return (
    <div className="w-full pb-12">
      <MarksPredictorTab
        marksData={marksData}
        marksStats={mergedStats}
        attendance={attendance}
        fullWidth
        standaloneLogo
        banner={banner ?? semesterNotice}
        coursesHeaderExtra={autoForAll}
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
