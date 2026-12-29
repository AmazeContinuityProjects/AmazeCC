"use client";

import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { useAtom } from "jotai";
import {
  Check,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  FlaskConical,
  LogOut,
  Plus,
  RotateCcw,
  Server,
  Settings2,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import AddCustomCourseModal from "./marks-predictor/AddCustomCourseModal";
import BottomSheet from "../shared/BottomSheet";
import {
  GhostButton,
  IconButton,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  SegmentedControl,
  StatTile,
  ToneBadge,
} from "../shared/primitives";
import { LIST_ROW, MICRO_LABEL, TONE_BADGE } from "@/lib/uiTokens";
import { storage } from "@/lib/storage";
import { getAssetPath } from "@/lib/utils";
import { useOverlayBack } from "@/lib/overlayStack";
import ThemeToggle from "../ThemeToggle";
import { settingsAtom } from "@/store/settingsAtoms";
import { toneForGrade } from "@/lib/gradeHistory";
import { predictGpa } from "@/lib/predictorGpa";
import { manualClassStats, type ClassStats } from "@/lib/gradeBoundaries";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { type CoursePredictionResult, computeCoursePrediction } from "@/lib/marksPredictor";
import {
  deleteCustomCourse,
  getCustomCourses,
  resetAllCoursePredictorState,
  saveCustomCourse,
  getCoursePredictorState,
  setCourseIgnored,
  type CustomCourseMock,
} from "@/lib/marksPredictorStorage";
import {
  buildCourseConfig,
  buildEnrolledCourses,
  useRemappedCourseStats,
  type EnrolledCourseItem,
} from "./marks-predictor/useCoursePredictionScope";
import CoursePredictorPage from "./marks-predictor/CoursePredictorPage";
import GradeGaugeSheet from "./marks-predictor/GradeGaugeSheet";
import GpaBreakdownSheet from "./marks-predictor/GpaBreakdownSheet";
import { useCourseStatsSources } from "./marks-predictor/useCourseStatsSources";

interface MarksPredictorTabProps {
  marksData: any;
  marksStats?: Record<string, any>;
  attendance?: any[];
  /** VTOP's grade history, the source of released NPTEL / online course grades. */
  allGradesData?: { grades?: unknown } | null;
  /** The semester `marksData` and `attendance` describe. */
  semesterId?: string;
  setActiveSubTab?: (subTab: string) => void;
  /** Standalone hosts (the /predictor route) drop the reading-column cap. */
  fullWidth?: boolean;
  /**
   * Standalone hosts: the list view leads with the AmazeCC logo and drops its
   * title block, the same header shape Friend Finder uses when it is its own
   * route. Subpages keep their back button and course title.
   */
  standaloneLogo?: boolean;
  /**
   * The semester the class statistics are keyed to (the standalone page pins
   * Fall 2026-27). The app omits it and the selected semester is read instead.
   * The class ids themselves are what the two servers are asked about.
   */
  statsSemesterId?: string;
  /** Extra square action beside the page's own controls (the /predictor Sync). */
  headerActionsExtra?: ReactNode;
  /** Standalone hosts: an explanatory block above the stat pair (empty data, a notice). */
  banner?: ReactNode;
  /** Third header item under the title on the list view, e.g. a semester badge. */
  titleBadge?: ReactNode;
  /** One line about the host's data scope, moved to the notes at the page bottom. */
  semesterNote?: ReactNode;
  /**
   * Standalone hosts: reopen this course on mount. The host reads it from the
   * URL, so a refresh or a shared link lands on the same subject page.
   */
  initialCourseCode?: string;
  /** Reports list/course transitions so the host can keep the URL in step. */
  onViewChange?: (view: { mode: "list" | "course"; courseCode: string }) => void;
  /** Sign-out action, surfaced in the settings hub. */
  onSignOut?: () => void;
}

/**
 * The marks predictor.
 *
 * This used to be two toggled views over one combined screen: a course strip
 * that switched between "individual" and an all-courses risk matrix. That put
 * the subject list and the prediction in the same place, so the matrix was the
 * first thing you saw and the individual course was a mode you had to find.
 *
 * It now follows the same shape as Grade History — a list of subjects, each
 * opening its own predictor page. The list is where you scan ("which course is
 * furthest behind"), the page is where you work ("what do I need on the FAT").
 *
 * The per-course page is shared with the course subpage's "Grade Predictor"
 * entry, so both places show the same numbers for the same course.
 */

/**
 * The list's subtitle backs the type into the same line as the code, so the
 * catalogue jargon takes the shorthand the space deserves: "Embedded Theory"
 * is the theory half of a blended theory+lab pair — "ETL"; "Theory Only"
 * collapses to "TO" and "Lab Only" to "LO".
 */
/** Stable empty default: a fresh `{}` each render would re-run the stats remap. */
const EMPTY_MARKS_STATS: Record<string, any> = {};

const isNonGradedCourse = (courseCode: string) => /N$/i.test(String(courseCode || "").trim());

const typeLabel = (course: EnrolledCourseItem) => {
  const type = course.courseType.toLowerCase();
  if (type.includes("theory only")) return "TO";
  if (type.includes("lab only")) return "LO";
  return type.includes("embedded") ? "ETL" : course.courseType;
};

/** The standalone header's leading mark: the app logo, linking home. */
function PredictorLogoLeading() {
  return (
    <Link
      href="/"
      className="inline-flex items-center transition-transform py-0.5"
      title="AmazeCC Home"
      aria-label="AmazeCC Home"
    >
      <img
        loading="lazy"
        decoding="async"
        src={getAssetPath("/favicon/favicon.svg")}
        alt="AmazeCC"
        className="h-9 w-9 sm:h-10 sm:w-10 object-contain"
      />
    </Link>
  );
}

export default function MarksPredictorTab({
  marksData,
  marksStats = EMPTY_MARKS_STATS,
  attendance = [],
  allGradesData,
  semesterId,
  setActiveSubTab,
  fullWidth = false,
  standaloneLogo = false,
  statsSemesterId,
  headerActionsExtra,
  banner,
  titleBadge,
  semesterNote,
  initialCourseCode,
  onViewChange,
  onSignOut,
}: MarksPredictorTabProps) {
  const [viewMode, setViewMode] = useState<"list" | "course">(initialCourseCode ? "course" : "list");
  const [activeCourseCode, setActiveCourseCode] = useState<string>(initialCourseCode ?? "");
  /** Phones open the gauge sheet first; the full page is its button. */
  const isMobileViewport = useMediaQuery("(max-width: 767px)");
  /**
   * The FFCS planner's dual pane, applied to this page: from md (tablet and
   * laptop widths) the subject list stays mounted on the left while the
   * subject page works on the right. Below md the page replaces the list,
   * exactly as before.
   */
  const isWideViewport = useMediaQuery("(min-width: 768px)");
  const isLgViewport = useMediaQuery("(min-width: 1024px)");
  const isDualPane = isWideViewport && viewMode === "course";
  /** The dual pane below lg: the list is an index only, so it sheds the
   *  columns that cannot fit and lets the subject pane carry the numbers. */
  const isNarrowDualPane = isDualPane && !isLgViewport;
  /** Desktop two-pane: the default 56rem column squeezed both panes until the
   *  subject rows and stat tiles truncated (owner), so widen the page. */
  const isWideDualPane = isDualPane && isLgViewport;
  const [settings, setSettings] = useAtom(settingsAtom);

  /**
   * The subject page is a back-able overlay of the list, so the system back
   * gesture (predictive back included) returns to the list instead of leaving
   * the predictor. Sheets opened on top register after this entry, so they
   * dismiss first, LIFO.
   */
  useOverlayBack("predictor-course", viewMode === "course", () => {
    setViewMode("list");
    onViewChange?.({ mode: "list", courseCode: "" });
    setRefreshTrigger((r) => r + 1);
  });
  const [gauge, setGauge] = useState<{
    course: EnrolledCourseItem;
    prediction: CoursePredictionResult;
    classStats: ClassStats | null;
  } | null>(null);
  /** Which GPA tile's breakdown sheet is open. */
  const [gpaSheet, setGpaSheet] = useState<"sgpa" | "cgpa" | null>(null);
  /** DOM slot in the shell's back-button row; the page portals its controls here. */
  const courseActionsRef = useRef<HTMLDivElement>(null);
  const [customCourses, setCustomCourses] = useState<CustomCourseMock[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  /** The header's settings hub: sources, list actions, theme, account, reset. */
  const [isCourseSettingsOpen, setIsCourseSettingsOpen] = useState(false);
  /** The overall-reset confirmation sheet — destructive, so it asks first. */
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  /** The custom subject's code awaiting its delete confirmation. */
  const [deleteCourseCode, setDeleteCourseCode] = useState<string | null>(null);
  /** The list's edit mode. The per-row hide/delete controls are rarely used
      assertions — excluding a real subject or removing a custom one — and a
      permanent column of them beside every row taxes the width of the very
      list that exists to be scanned. So they surface only while the back-row
      toggle in the corner is on; turning it off re-hides them, and any
      exclusion made while it was on keeps its dimmed row and Ignored badge. */
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    setCustomCourses(getCustomCourses());
  }, [refreshTrigger]);

  // Parse all enrolled courses from VTOP marksData and attendance
  const enrolledCourses: EnrolledCourseItem[] = useMemo(
    () => buildEnrolledCourses(marksData, attendance, customCourses, { grades: allGradesData?.grades, semesterId }),
    [marksData, attendance, customCourses, allGradesData, semesterId],
  );

  const activeCourse = useMemo(
    () => enrolledCourses.find((c) => c.courseCode === activeCourseCode) ?? null,
    [enrolledCourses, activeCourseCode],
  );

  // The semester the two stat servers are asked about. The standalone page
  // pins it; the app reads its own selection, which is also what its stored
  // marks belong to.
  const [statsSemester, setStatsSemester] = useState(statsSemesterId ?? "");
  useEffect(() => {
    if (statsSemesterId) {
      setStatsSemester(statsSemesterId);
      return;
    }
    try {
      setStatsSemester((storage.settings.get() as { currSemesterID?: string } | null)?.currSemesterID ?? "");
    } catch {
      /* storage unavailable */
    }
  }, [statsSemesterId]);

  // Per-subject stats source (Auto by default: the larger sample wins), shared
  // by the app and the standalone page instead of reimplemented in a wrapper.
  const sources = useCourseStatsSources(enrolledCourses, marksStats, statsSemester);

  // The grading context the engine read needs the REMAPPED cohort statistics —
  // `{ overall, assessments-by-title }` per class id — the same shape the marks
  // subpage builds before its ladder resolves. Reading the raw sync atom
  // directly found no `overall` key on any entry, which silently resolved
  // every curved course to the fixed ladder on this list.
  const cohortStats = useRemappedCourseStats(sources.mergedStats, enrolledCourses);

  // One prediction per course, computed from whatever regimen is stored for it.
  // Read-only: the list never mutates a course's configuration, it just reflects it.
  // Grading context resolves the same ladder the marks subpage shows: the
  // theory half's class distribution shifts the bands for curve-graded
  // courses, so a subject cannot say "A" on one screen and "C" on the other.
  const predictions = useMemo(() => {
    // The revision rides the deps on purpose: the course page saves its changes
    // into the course's storage key while this list is mounted, and storage
    // offers no subscription — coming back must re-read it.
    void refreshTrigger;
    const byCode = new Map<string, CoursePredictionResult>();
    for (const course of enrolledCourses) {
      const stored = getCoursePredictorState(course.courseCode);
      const config = buildCourseConfig(course, stored);
      const classNbr = course.theoryCourse?.classNbr || course.labCourse?.classNbr;
      const overall = classNbr ? cohortStats?.[classNbr]?.overall : null;
      // The reader's own curve for this course, when set, wins — the same rule
      // the course page applies, so the list and the page agree.
      const classStats =
        manualClassStats(stored?.classStatsOverride) ?? (overall && Number.isFinite(overall.mean) ? overall : null);
      byCode.set(
        course.courseCode,
        computeCoursePrediction({
          courseCode: course.courseCode,
          courseTitle: course.courseTitle,
          courseType: course.courseType,
          theoryAssessments: config.theory,
          labAssessments: config.lab,
          theoryCredits: config.theoryCredits,
          labCredits: config.labCredits,
          courseSystem: course.courseSystem ?? null,
          classStats,
        }),
      );
    }
    return byCode;
  }, [enrolledCourses, cohortStats, refreshTrigger]);

  // A released grade has no room left to improve, so it sorts last.
  const sortedCourses = useMemo(() => {
    const room = (c: EnrolledCourseItem) =>
      c.releasedGrade ? -1 : (predictions.get(c.courseCode)?.pointsLostScaled ?? 0);
    return [...enrolledCourses].sort((a, b) => room(b) - room(a));
  }, [enrolledCourses, predictions]);

  // The engine-derived letters the GPA pair aggregates: the pace grade per
  // course (current performance continued) and the absolute ceiling
  // (`100 − points lost`).
  const paceGrades = useMemo(
    () => Object.fromEntries([...predictions].map(([code, p]) => [code, p.optimalGrade?.letter ?? null])),
    [predictions],
  );
  const ceilingGrades = useMemo(
    () => Object.fromEntries([...predictions].map(([code, p]) => [code, p.maximisableGrade.letter])),
    [predictions],
  );

  // Which subjects the user held out of the GPA pair — read per course from
  // storage (no subscriptions, so the same revision rides the deps). Ignored
  // rows stay on the list; only the SGPA/CGPA cards stop reading them.
  const ignoredCodes = useMemo(() => {
    void refreshTrigger;
    return new Set(
      enrolledCourses.filter((c) => getCoursePredictorState(c.courseCode)?.ignored === true).map((c) => c.courseCode),
    );
  }, [enrolledCourses, refreshTrigger]);

  // The per-subject rows the GPA sheets explain: the same predictions and
  // exclusions the two tiles aggregate.
  const gpaCourses = useMemo(
    () =>
      enrolledCourses.map((course) => ({
        course,
        prediction: predictions.get(course.courseCode)!,
        ignored: ignoredCodes.has(course.courseCode),
      })),
    [enrolledCourses, predictions, ignoredCodes],
  );

  // The headline pair above the subject list: where the semester's predicted
  // grades land as a GPA, and what that does to the cumulative figure. Both
  // readings come from the grade-insights engine's letters (`predictGpa`);
  // each tile leads with optimal (current performance continued) and quotes
  // its maximisable / most-desirable companion underneath.
  const gpa = useMemo(
    () =>
      predictGpa(
        enrolledCourses
          // Excluded, not hidden: an ignored subject is inert for the
          // aggregation but keeps its row and its own prediction. Course codes
          // ending with "N" are non-graded and do not count into CGPA.
          .filter((c) => !ignoredCodes.has(c.courseCode) && !isNonGradedCourse(c.courseCode))
          .map((c) => ({
            credits: c.credits,
            // A released grade is final: it is both the pace and the ceiling.
            optimal: c.releasedGrade?.letter ?? paceGrades[c.courseCode] ?? null,
            maximisable: c.releasedGrade?.letter ?? ceilingGrades[c.courseCode] ?? null,
            inPublishedCgpa: c.releasedGrade?.inPublishedCgpa,
          })),
        marksData?.cgpa,
      ),
    [enrolledCourses, paceGrades, ceilingGrades, marksData, ignoredCodes],
  );

  const openCourse = (code: string) => {
    setActiveCourseCode(code);
    setViewMode("course");
    onViewChange?.({ mode: "course", courseCode: code });
  };

  /**
   * Phones open the gauge sheet first: the list is a scan, and the meter
   * answers "where am I" without leaving it. The sheet's button opens the
   * full page. Tablets and desktop keep the direct route.
   */
  const openCourseOrGauge = (course: EnrolledCourseItem) => {
    if (!isMobileViewport || course.releasedGrade) {
      openCourse(course.courseCode);
      return;
    }
    const stored = getCoursePredictorState(course.courseCode);
    const classNbr = course.theoryCourse?.classNbr || course.labCourse?.classNbr;
    const overall = classNbr ? cohortStats?.[classNbr]?.overall : null;
    setGauge({
      course,
      prediction: predictions.get(course.courseCode)!,
      classStats:
        manualClassStats(stored?.classStatsOverride) ?? (overall && Number.isFinite(overall.mean) ? overall : null),
    });
  };

  const handleAddCustomCourse = (course: CustomCourseMock) => {
    saveCustomCourse(course);
    setRefreshTrigger((r) => r + 1);
    openCourse(course.courseCode);
  };

  // The overall reset: wipe the store (what-ifs, regimens, goals, custom
  // subjects) and re-derive everything from VTOP. The revision bump makes the
  // list's prediction memo re-read the emptied storage immediately.
  const handleResetAll = () => {
    resetAllCoursePredictorState();
    setCustomCourses([]);
    setRefreshTrigger((r) => r + 1);
    setIsResetConfirmOpen(false);
  };

  // Excluding a subject from the pair is reversible and cheap, so it needs no
  // confirmation — flip, revision bump, the cards recompute.
  const handleToggleIgnored = (courseCode: string, ignored: boolean) => {
    setCourseIgnored(courseCode, ignored);
    setRefreshTrigger((r) => r + 1);
  };

  // Removing a custom subject drops the subject itself and the whole state
  // saved against its code (its keystones live in the state store). The list
  // pre-filters so the row disappears in the same commit the sheet closes.
  const handleDeleteCustom = () => {
    if (!deleteCourseCode) return;
    deleteCustomCourse(deleteCourseCode);
    const code = deleteCourseCode;
    setCustomCourses((list) => list.filter((c) => c.courseCode !== code));
    setDeleteCourseCode(null);
    setRefreshTrigger((r) => r + 1);
  };

  // The course's own name leads; the code is the identifier line under it.
  // The list keeps only a short badge under its title - the explanations live
  // at the bottom of the page, out of the first screen's way.
  const title = viewMode === "course" ? (activeCourse?.courseTitle ?? "Course") : "Grade predictor";
  const activePrediction = activeCourse ? predictions.get(activeCourse.courseCode) : null;
  // The course page's facts ride the code line itself: one compact line
  // instead of a separate badge row under the header.
  const subtitle =
    viewMode === "course" && activeCourse ? (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <span>{activeCourse.courseCode}</span>
        <ToneBadge tone="zinc" size="sm">
          {activeCourse.courseType}
        </ToneBadge>
        {activeCourse.releasedGrade ? (
          <ToneBadge tone="emerald" size="sm">
            Grade released
          </ToneBadge>
        ) : (
          <ToneBadge tone="violet" size="sm">
            {activePrediction?.theoryCredits ?? 0}T + {activePrediction?.labCredits ?? 0}L
          </ToneBadge>
        )}
      </span>
    ) : (
      titleBadge
    );
  const logoHeader = standaloneLogo && viewMode === "list";

  /** Both servers' numbers for the open subject, as pills for its header. */
  const renderSourceDetail = (course: EnrolledCourseItem) => {
    const detail = sources.sourceDetailFor(course);
    if (!detail) return null;
    return (
      <>
        <ToneBadge tone="indigo" size="sm">
          AmazeCC {detail.amazecc ? `μ ${detail.amazecc.mean.toFixed(1)} · n ${detail.amazecc.count}` : "no data"}
        </ToneBadge>
        <ToneBadge tone="violet" size="sm">
          UniCC {detail.unicc ? `μ ${detail.unicc.mean.toFixed(1)} · n ${detail.unicc.count}` : "no data"}
        </ToneBadge>
      </>
    );
  };

  return (
    <PageShell
      eyebrow="Academics · Simulator"
      title={title}
      subtitle={subtitle}
      width={fullWidth ? "full" : isWideDualPane ? "wide" : "default"}
      leading={logoHeader ? <PredictorLogoLeading /> : undefined}
      onBack={() => {
        if (viewMode === "course") {
          setViewMode("list");
          onViewChange?.({ mode: "list", courseCode: "" });
          // The course page just saved its what-ifs into this course's storage
          // key; localStorage has no subscription, so the list's prediction
          // memo needs a revision to re-read it — otherwise the subject rows
          // keep showing the letters from before the user changed anything.
          setRefreshTrigger((r) => r + 1);
          return;
        }
        setActiveSubTab && setActiveSubTab("overview");
      }}
      actions={
        viewMode === "course" ? (
          // The slot the per-course page portals its regimen/reset controls
          // into, so they share the back button's row like the curriculum
          // page's toolbar; the badge keeps the mode visible.
          <div ref={courseActionsRef} className="flex items-center gap-2 pt-0.5 shrink-0">
            {headerActionsExtra}
          </div>
        ) : (
          // Three controls on the list: sync (from the host), the settings hub
          // and the edit toggle. Sources, theme, sign-out and the overall reset
          // live inside the hub instead of competing for this corner.
          <>
            {headerActionsExtra}
            <IconButton onClick={() => setIsCourseSettingsOpen(true)} title="Settings">
              <Settings2 className="w-4 h-4" />
            </IconButton>
            <IconButton
              onClick={() => setIsEditMode((on) => !on)}
              title={
                isEditMode
                  ? "Done editing — hide the subject controls"
                  : "Edit subjects — show exclude and delete controls"
              }
            >
              {isEditMode ? <Check className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            </IconButton>
          </>
        )
      }
    >
      <div
        className={`w-full ${fullWidth || isWideDualPane ? "" : "max-w-3xl mx-auto"} space-y-3.5 pb-12 animate-in fade-in duration-200 text-left select-none overflow-hidden`}
      >
        <div
          className={
            isDualPane
              ? "grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)] md:items-start gap-5 lg:gap-6"
              : ""
          }
        >
          <div className={`min-w-0 space-y-3.5 ${viewMode === "course" && !isWideViewport ? "hidden" : ""}`}>
            {banner}
            {/* In the narrow dual pane the subject on the right already shows
                this pair; the list column is an index and keeps only rows. */}
            {isNarrowDualPane ? null : (
              <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-3">
                {/* SGPA leads the pair. CGPA's badge already reads "Projected"
                  (or "VTOP" while the anchor stands untouched), so its label is
                  just "CGPA" — repeating the badge truncated it on a phone.
                  Optimal still leads inside each tile; the maximisable reading
                  — semester SGPA if everything were maxed — quotes beneath. */}
                <button
                  type="button"
                  onClick={() => setGpaSheet("sgpa")}
                  aria-label="Open the SGPA breakdown"
                  className="h-full min-w-0 text-left cursor-pointer transition-transform active:scale-[0.99]"
                >
                  {/* Short label and sub so the badge stays on the label's line
                      and nothing truncates in a narrow column (owner). */}
                  <StatTile
                    label="SGPA"
                    value={gpa.optimalCredits > 0 ? gpa.optimalSgpa.toFixed(2) : "—"}
                    badge="Projected"
                    tone="indigo"
                    height="h-full min-h-28"
                    wrapSub
                    sub={
                      gpa.optimalCredits < gpa.semesterCredits
                        ? `${gpa.optimalCredits} of ${gpa.semesterCredits} cr graded`
                        : `best case ${gpa.maximisableSgpa.toFixed(2)}`
                    }
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setGpaSheet("cgpa")}
                  aria-label="Open the CGPA breakdown"
                  className="h-full min-w-0 text-left cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <StatTile
                    label="CGPA"
                    value={gpa.optimalCgpa == null ? "—" : gpa.optimalCgpa.toFixed(2)}
                    badge={gpa.optimalCgpa == null ? "—" : gpa.optimalCgpaIsAnchor ? "VTOP" : "Projected"}
                    tone="cyan"
                    height="h-full min-h-28"
                    wrapSub
                    sub={gpa.desirableCgpa == null ? "sync grades first" : `best case ${gpa.desirableCgpa.toFixed(2)}`}
                  />
                </button>
              </div>
            )}

            <div className="space-y-3 mt-2">
              <SectionHeader icon={FlaskConical} title="Courses" count={enrolledCourses.length} />
              {enrolledCourses.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-border-ink text-center">
                  <p className="text-sm font-bold text-text-muted">No courses found</p>
                  <p className="text-xs text-text-muted mt-1">
                    Pull your marks from VTOP, or add a custom subject to simulate.
                  </p>
                </div>
              ) : (
                <ListShell>
                  {sortedCourses.map((course) => {
                    const prediction = predictions.get(course.courseCode)!;
                    const deficit = prediction.pointsLostScaled;
                    const released = course.releasedGrade;
                    const letter = released?.letter ?? prediction.optimalGrade?.letter;
                    const isIgnored = ignoredCodes.has(course.courseCode);
                    const isNonGraded = isNonGradedCourse(course.courseCode);
                    // Every test already carries a faculty-posted mark: there
                    // is no room left to improve, so the row reports the final
                    // total instead of a points-lost figure that can only be 0.
                    const assessments = [
                      ...(prediction.theoryStats?.assessments ?? []),
                      ...(prediction.labStats?.assessments ?? []),
                    ];
                    const allPosted =
                      assessments.length > 0 && assessments.every((asm) => !asm.isPending && !asm.isSimulated);
                    return (
                      <div key={course.courseCode} className="flex items-stretch gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            isEditMode
                              ? course.isCustom
                                ? setDeleteCourseCode(course.courseCode)
                                : handleToggleIgnored(course.courseCode, !isIgnored)
                              : openCourseOrGauge(course)
                          }
                          title={
                            isEditMode
                              ? course.isCustom
                                ? `Remove ${course.courseTitle}`
                                : isIgnored
                                  ? "Include this subject in SGPA and CGPA again"
                                  : "Exclude this subject from SGPA and CGPA"
                              : undefined
                          }
                          className={`${LIST_ROW} cursor-pointer group flex-1 min-w-0 ${isIgnored ? "opacity-55" : ""}`}
                        >
                          {/* The hub grammar: the leading tile is the row's state.
                              In edit mode it becomes the action itself (eye to
                              exclude, trash for a custom subject) instead of a
                              second control on the right. */}
                          <span
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border font-black font-outfit text-sm ${
                              isEditMode
                                ? course.isCustom
                                  ? TONE_BADGE.red
                                  : isIgnored
                                    ? TONE_BADGE.emerald
                                    : TONE_BADGE.zinc
                                : (TONE_BADGE[toneForGrade(letter)] ?? TONE_BADGE.zinc)
                            }`}
                          >
                            {isEditMode ? (
                              course.isCustom ? (
                                <Trash2 className="w-4 h-4" />
                              ) : isIgnored ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4" />
                              )
                            ) : (
                              (letter ?? "–")
                            )}
                          </span>
                          <span className="sr-only">
                            {isEditMode
                              ? course.isCustom
                                ? "Remove subject"
                                : isIgnored
                                  ? "Include subject in GPA"
                                  : "Exclude subject from GPA"
                              : `${released ? "Released" : "Predicted"} grade ${letter ?? "not available"}`}
                          </span>
                          <ListRowText
                            title={course.courseTitle}
                            subtitle={`${course.courseCode} · ${typeLabel(course)} · ${course.credits} credits`}
                          />
                          <span className="flex items-center gap-3 shrink-0">
                            {isNarrowDualPane || isIgnored ? null : released ? (
                              <span className="w-20 text-right">
                                <span className="block text-sm font-black font-outfit tabular-nums text-success-foreground">
                                  {released.total ?? "—"}
                                </span>
                                <span className={`block ${MICRO_LABEL}`}>released</span>
                              </span>
                            ) : allPosted ? (
                              <span className="w-20 text-right text-sm font-black font-outfit tabular-nums text-success-foreground">
                                {prediction.currentStandingPct.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="w-20 text-right">
                                <span className="block text-sm font-bold font-outfit text-text-muted">
                                  {deficit > 0 ? `-${deficit.toFixed(1)}` : "0.0"}
                                </span>
                                <span className={`block ${MICRO_LABEL}`}>pts lost</span>
                              </span>
                            )}
                            {isNonGraded ? (
                              <ToneBadge tone="zinc" size="sm">
                                Non-graded
                              </ToneBadge>
                            ) : isIgnored ? (
                              // The pair no longer counts this course; the
                              // leading tile already carries the exclusion
                              // glyph, this names it. Small, so the row keeps
                              // room for the subject on a phone.
                              <ToneBadge tone="zinc" size="sm">
                                Ignored
                              </ToneBadge>
                            ) : null}
                            <ChevronRight className="w-4 h-4 text-text-muted" />
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </ListShell>
              )}
            </div>

            {/* The page's explanations, kept at the bottom so the first screen
                is just the pair and the subjects. */}
            <div className="space-y-1 px-1 pt-2 text-xs leading-relaxed font-medium text-text-muted">
              {semesterNote ? <p>{semesterNote}</p> : null}
              <p>Sorted by where you have the most room to improve. Tap a subject to simulate it.</p>
              <p>A/U shows each subject&apos;s stats source; Auto picks the larger sample.</p>
            </div>
          </div>
          {viewMode === "course" ? (
            <div className="min-w-0">
              <AnimatePresence mode="wait">
                {activeCourse ? (
                  <CoursePredictorPage
                    key={activeCourse.courseCode}
                    course={activeCourse}
                    marksStats={cohortStats}
                    actionsSlotRef={courseActionsRef}
                    compact={isDualPane}
                    sourceDetail={renderSourceDetail(activeCourse)}
                    sourceCycle={{
                      label: sources.isSourceAuto(activeCourse)
                        ? "Auto"
                        : sources.sourceForCourse(activeCourse) === "unicc"
                          ? "UniCC"
                          : "AmazeCC",
                      onCycle: () => {
                        const order = ["auto", "unicc", "amazecc"] as const;
                        const current = sources.isSourceAuto(activeCourse)
                          ? "auto"
                          : sources.sourceForCourse(activeCourse);
                        const next = order[(order.indexOf(current) + 1) % order.length];
                        sources.handleSourceChange(activeCourse, next);
                      },
                    }}
                  />
                ) : (
                  <div
                    key="empty"
                    className="p-6 rounded-2xl border border-dashed border-border-muted dark:border-border-muted text-center"
                  >
                    <p className="text-sm font-bold text-text-muted dark:text-text-muted">No course selected</p>
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode("list");
                        onViewChange?.({ mode: "list", courseCode: "" });
                        setRefreshTrigger((r) => r + 1);
                      }}
                      className="mt-3 text-xs font-bold text-text-primary dark:text-text-primary hover:underline"
                    >
                      Back to the list
                    </button>
                  </div>
                )}
              </AnimatePresence>
            </div>
          ) : null}
        </div>
      </div>

      <AnimatePresence>
        {isAddCustomOpen && (
          <AddCustomCourseModal
            isOpen={isAddCustomOpen}
            onClose={() => setIsAddCustomOpen(false)}
            onAddCourse={handleAddCustomCourse}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCourseSettingsOpen ? (
          <BottomSheet
            onClose={() => setIsCourseSettingsOpen(false)}
            overlayId="predictor-course-settings"
            placement="bottom-center"
            maxWidth="max-w-md"
            title="Settings"
            subtitle="Sources, subjects and account"
            icon={<Settings2 className="w-4 h-4" />}
            accent="icon-tone icon-tone-teal"
          >
            <div className="space-y-4 px-1 pt-1">
              {/* Per-subject statistics source. */}
              <section className="space-y-2">
                <SectionHeader
                  icon={Server}
                  title="Stats sources"
                  count={enrolledCourses.filter((course) => !course.isCustom).length}
                />
                <ListShell>
                  {enrolledCourses
                    .filter((course) => !course.isCustom)
                    .map((course) => {
                      const detail = sources.sourceDetailFor(course);
                      return (
                        <div key={course.courseCode} className="flex items-center gap-3 px-4 py-2.5">
                          <ListRowText
                            title={course.courseTitle}
                            subtitle={`${course.courseCode} · A ${detail?.amazecc?.count ?? 0} · U ${detail?.unicc?.count ?? 0}`}
                          />
                          <SegmentedControl<"auto" | "amazecc" | "unicc">
                            options={[
                              { value: "auto", label: "Auto", title: "Use the server with the larger sample" },
                              { value: "amazecc", label: "AmazeCC" },
                              { value: "unicc", label: "UniCC" },
                            ]}
                            value={sources.isSourceAuto(course) ? "auto" : sources.sourceForCourse(course)}
                            onChange={(value) => sources.handleSourceChange(course, value)}
                          />
                        </div>
                      );
                    })}
                </ListShell>
                <p className="px-1 text-xs font-medium leading-relaxed text-text-muted">
                  Auto reads whichever server has the larger sample (A = AmazeCC, U = UniCC). A manual pick is
                  remembered per subject.
                </p>
              </section>

              {/* List-level actions. */}
              <section className="space-y-2">
                <SectionHeader icon={FlaskConical} title="Course list" />
                <ListShell>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCourseSettingsOpen(false);
                      setIsAddCustomOpen(true);
                    }}
                    className={`${LIST_ROW} cursor-pointer group`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl icon-tone icon-tone-teal">
                      <Plus className="w-4 h-4" />
                    </span>
                    <ListRowText title="Add subject" subtitle="A custom subject to simulate" />
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
                  </button>
                  <button
                    type="button"
                    disabled={!sources.hasManualSource}
                    onClick={() => {
                      setIsCourseSettingsOpen(false);
                      sources.resetSources();
                    }}
                    className={`${LIST_ROW} cursor-pointer group disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl icon-tone icon-tone-mint">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <ListRowText title="Auto for all" subtitle="Return every subject to the larger sample" />
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </ListShell>
              </section>

              {/* Appearance, account and the destructive reset. */}
              <section className="space-y-2">
                <SectionHeader icon={UserRound} title="App & account" />
                <ListShell>
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <ListRowText title="Theme" subtitle="Light or dark" />
                    <ThemeToggle />
                  </div>
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <ListRowText title="Compact F band" subtitle="Keep F small so S–E fill the meter" />
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.predictorCompactFBand ?? true}
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          predictorCompactFBand: !(prev.predictorCompactFBand ?? true),
                        }))
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                        (settings.predictorCompactFBand ?? true)
                          ? "bg-primary border-border-ink"
                          : "bg-surface-secondary border-border-strong"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface border border-border-ink transition-transform ${
                          (settings.predictorCompactFBand ?? true) ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                  {onSignOut ? (
                    <button type="button" onClick={onSignOut} className={`${LIST_ROW} cursor-pointer group`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl icon-tone icon-tone-neutral">
                        <LogOut className="w-4 h-4" />
                      </span>
                      <ListRowText title="Sign out" subtitle="Forget this device's login" />
                      <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCourseSettingsOpen(false);
                      setIsResetConfirmOpen(true);
                    }}
                    className={`${LIST_ROW} cursor-pointer group`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl icon-tone icon-tone-coral">
                      <RotateCcw className="w-4 h-4" />
                    </span>
                    <ListRowText title="Reset predictor stats" subtitle="Every subject back to VTOP marks" />
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </ListShell>
              </section>
            </div>
          </BottomSheet>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {gauge ? (
          <GradeGaugeSheet
            course={gauge.course}
            prediction={gauge.prediction}
            classStats={gauge.classStats}
            onClose={() => setGauge(null)}
            onOpenDetails={() => {
              const code = gauge.course.courseCode;
              setGauge(null);
              openCourse(code);
            }}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {gpaSheet ? (
          <GpaBreakdownSheet
            kind={gpaSheet}
            gpa={gpa}
            cumulative={(marksData as { cgpa?: { cgpa?: unknown; creditsEarned?: unknown } } | null)?.cgpa ?? null}
            courses={gpaCourses}
            onClose={() => setGpaSheet(null)}
          />
        ) : null}
      </AnimatePresence>

      {/* Overall reset — asks before it wipes what every course saved. */}
      {isResetConfirmOpen ? (
        <ConfirmSheet
          overlayId="predictor-reset-all"
          title="Reset every course's stats?"
          body="All saved changes drop — what-if marks, custom regimens, goals and any custom subjects. Every course row returns to the marks VTOP published, and the SGPA pair recomputes from those. This cannot be undone."
          confirmLabel="Reset to zero"
          confirmIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClose={() => setIsResetConfirmOpen(false)}
          onConfirm={handleResetAll}
        />
      ) : null}

      {/* Removing a custom subject — the deletion is ours to ask about. */}
      {deleteCourseCode ? (
        <ConfirmSheet
          overlayId="predictor-delete-course"
          title={`Remove ${customCourses.find((c) => c.courseCode === deleteCourseCode)?.courseTitle ?? deleteCourseCode}?`}
          body="The subject is removed from the list together with everything saved against it — its regimen, what-if marks and goal. Adding it back starts fresh."
          confirmLabel="Remove subject"
          confirmIcon={<Trash2 className="w-3.5 h-3.5" />}
          onClose={() => setDeleteCourseCode(null)}
          onConfirm={handleDeleteCustom}
        />
      ) : null}
    </PageShell>
  );
}

/**
 * One destructive-ask sheet, sized to the question. A bottom sheet rather than
 * a native confirm() — that is blocked in some in-app browsers, and this page
 * already speaks in sheets. Red, because what it discards is work the user
 * shaped.
 */
function ConfirmSheet({
  overlayId,
  title,
  body,
  confirmLabel,
  confirmIcon,
  onClose,
  onConfirm,
}: {
  overlayId: string;
  title: string;
  body: string;
  confirmLabel: string;
  confirmIcon: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <BottomSheet onClose={onClose} overlayId={overlayId} maxWidth="max-w-md">
      <div className="space-y-3.5 pb-2">
        <div className="space-y-1.5">
          <h3 className="text-base font-bold text-danger-foreground font-outfit tracking-tight">{title}</h3>
          <p className="text-xs font-medium leading-relaxed text-text-secondary dark:text-text-muted">{body}</p>
        </div>
        <div className="flex gap-2.5">
          <GhostButton onClick={onClose} title="Keep things as they are" className="flex-1 justify-center">
            Cancel
          </GhostButton>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[10px] border-2 border-border-ink bg-coral text-highlight-foreground text-xs font-bold shadow-brutal-sm brutal-press cursor-pointer"
          >
            {confirmIcon}
            {confirmLabel}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
