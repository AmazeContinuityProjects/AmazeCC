"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { syncEngine } from "@/lib/sync-engine";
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
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import { EmptyPanel, IconButton, ToneBadge } from "../shared/primitives";

const MarksPredictorTab = dynamic(() => import("@/components/custom/exams/MarksPredictorTab"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading your predictor…</span>
    </div>
  ),
});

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
 * Everything about the subject list itself - the per-subject stats source,
 * the course page, the GPA sheets - lives in `MarksPredictorTab`, shared with
 * the app's own predictor, so both surfaces have the same features.
 */
export default function PredictorStudio({ onSignOut }: { onSignOut?: () => void }) {
  const [marksData, setMarksData] = useState<object>({});
  const [attendance, setAttendance] = useState<unknown[]>([]);
  /** Every semester's grades live in one key, so this needs no Fall copy. */
  const [allGradesData, setAllGradesData] = useState<{ grades?: unknown } | null>(null);
  const [hasData, setHasData] = useState(false);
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
    setAllGradesData(storage.allGrades.get() as { grades?: unknown } | null);
    setHasData(predictorData.has(SEMESTER.vtopId));
  }, []);

  useEffect(() => {
    hydrate();
    // Another tab may sync; predictor keys are the shared context this page owns.
    const onStorage = (event: StorageEvent) => {
      if (predictorData.owns(event.key) || event.key === "allGrades") hydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hydrate]);

  /**
   * Sync the pinned semester's VTOP data into the predictor's own namespace.
   *
   * One purpose-built op (`predictor`), not the `attendanceMarks` op: that one
   * persists into the app's `marks` / `attendance` keys and would replace the
   * student's selected semester with Fall data. Grades are the exception: the
   * app keeps every semester's under one key, so refreshing it is safe.
   */
  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      openSyncSession(`${SEMESTER.label} Sync`);
      appendSyncLine(`Fetching ${SEMESTER.label} attendance & marks…`, "loading");
      const result = await syncEngine.sync<{ courses?: number }>("predictor", {
        semesterId: SEMESTER.vtopId,
      });
      appendSyncLine(`Saved ${result?.courses ?? 0} courses to the predictor's own data.`, "success");
      hydrate();

      // NPTEL / online results are published in VTOP's grade view, not on the
      // marks page. Marks are already saved, so a failure here only costs those.
      appendSyncLine("Checking for released grades…", "loading");
      try {
        await syncEngine.sync("all-grades", { semesterId: SEMESTER.vtopId });
        appendSyncLine("Released grades are up to date.", "success");
        hydrate();
        closeSyncSession(1200, "success");
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        appendSyncLine(`Marks saved, but grades could not be fetched: ${reason}`, "error");
        closeSyncSession(3000, "error");
      }
    } catch (err) {
      if (isAuthError(err)) {
        sessionBeforeLogin.current = storage.vtopSession.get()?.fetchedAt ?? 0;
        setAwaitingLogin(true);
        // Authenticate only: this page retries its own op once the sheet closes.
        openLoginSyncSession("Sign in with VTOP", { light: true });
      } else {
        appendSyncLine(err instanceof Error ? err.message : String(err), "error");
        closeSyncSession(3000, "error");
      }
    } finally {
      setIsSyncing(false);
    }
  }, [hydrate, isSyncing]);

  // The sign-in sheet closes after authenticating; retry the Fall op if it
  // actually produced a newer session (a dismissed sheet must not loop).
  useEffect(() => {
    if (!awaitingLogin || syncSession.open) return;
    setAwaitingLogin(false);
    const fetchedAt = storage.vtopSession.get()?.fetchedAt ?? 0;
    if (fetchedAt > sessionBeforeLogin.current) void handleSync();
  }, [awaitingLogin, syncSession.open, handleSync]);

  // Sync is the host's one header action; the settings hub carries sign-out,
  // theme and the rest.
  const syncAction = (
    <IconButton
      className="relative hit-expand"
      onClick={handleSync}
      title={isSyncing ? "Syncing Fall data…" : `Sync ${SEMESTER.shortLabel} data`}
      disabled={isSyncing}
    >
      <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
    </IconButton>
  );

  const banner = hasData ? undefined : (
    <EmptyPanel
      icon={<RefreshCw className="w-7 h-7" />}
      title={`No ${SEMESTER.label} data yet`}
      description="Sync your Fall attendance and marks to open the predictor. They are stored under the predictor's own key, so your current semester in the app is untouched."
      action={
        <button
          type="button"
          onClick={handleSync}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-primary/90 active:scale-[0.98] text-primary-foreground font-bold px-5 py-2.5 text-sm shadow-xs transition-all cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          Sync Fall data
        </button>
      }
    />
  );

  return (
    <div className="w-full pb-12">
      <MarksPredictorTab
        marksData={marksData}
        attendance={attendance}
        allGradesData={allGradesData}
        semesterId={SEMESTER.vtopId}
        fullWidth
        standaloneLogo
        statsSemesterId={SEMESTER.vtopId}
        banner={banner}
        titleBadge={<ToneBadge tone="indigo">{SEMESTER.shortLabel}</ToneBadge>}
        semesterNote={`${SEMESTER.label} only · ${SEMESTER.vtopId}. Your app's selected semester is not read here.`}
        headerActionsExtra={syncAction}
        initialCourseCode={initialCourseCode}
        onViewChange={handleViewChange}
        onSignOut={onSignOut}
      />
    </div>
  );
}
