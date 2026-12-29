"use client";

import { effectiveClassStats, isEarlyEstimate, MIN_CURVE_SAMPLE } from "@/lib/gradeBoundaries";
import ClassCurveEditor from "./ClassCurveEditor";
import { gradeMargin } from "@/lib/gradeInsights";
import PredictionDetailsSheet from "./PredictionDetailsSheet";
import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ChevronRight,
  Gauge,
  HelpCircle,
  Plus,
  RotateCcw,
  Sliders,
  ShieldCheck,
  Zap,
} from "lucide-react";
/**
 * Pale edge tints for an assessment row: the hue identifies the half at low
 * saturation, so a page of rows stays calm instead of turning neon.
 */
const ASSESSMENT_EDGE: Record<string, string> = {
  blue: "bg-secondary",
  emerald: "bg-mint/60",
  violet: "bg-grade-s/60",
};
import { assessmentStatsKey } from "@/lib/marksSync";
import { TONE_TEXT } from "@/lib/uiTokens";
import {
  GhostButton,
  IconButton,
  ListRowText,
  ListShell,
  SectionHeader,
  StatTile,
  ToneBadge,
  ToneDot,
} from "../../shared/primitives";
import {
  isAssessmentPublished,
  isEmbeddedCourse,
  isFinalExamAssessment,
  remainingWeightFor,
  useCoursePredictionScope,
  weightFreezeFor,
  type EnrolledCourseItem,
} from "./useCoursePredictionScope";
import { PredictorTourProvider, usePredictorTour } from "./tour/TourProvider";
import AssessmentMarkSheet from "./AssessmentMarkSheet";
import AddAssessmentSheet from "./AddAssessmentSheet";
import GradeLadderChart, { type LadderBand } from "./GradeLadderChart";
import SubjectMeterCard from "./SubjectMeterCard";
import AssessmentRegimenEditor from "./AssessmentRegimenEditor";
import ReleasedGradePanel from "./ReleasedGradePanel";
import TargetGradeSolver from "./TargetGradeSolver";

/**
 * The grade-insights playground is parked at the product owner's request.
 * Flipping this back to true restores the ladder, curve editor and source
 * control exactly as they were.
 */
const SHOW_GRADE_INSIGHTS = false;

/* ------------------------------------------------------------------ */
/* Per-assessment row: the outer list's row language; editing lives in  */
/* the bottom sheet                                                     */
/* ------------------------------------------------------------------ */

function AssessmentStatRow({
  asm,
  tone,
  component,
  cohortStat,
  onOpen,
}: {
  asm: {
    id: string;
    title: string;
    maxMark: number;
    weightagePercent: number;
    scoredMark: number | null;
    percentage: number;
    isPending: boolean;
    isSimulated: boolean;
    scoredWeight: number;
    lostWeight: number;
  };
  tone: "blue" | "emerald" | "violet";
  /** Which half this row belongs to; also names the edge line for AT. */
  component: "theory" | "lab";
  /** μ/σ the class synced for this assessment (null = no data yet). */
  cohortStat?: { count: number; mean: number; sd: number } | null;
  onOpen: () => void;
}) {
  const freeze = weightFreezeFor(asm);

  const stateBadge = asm.isSimulated
    ? { tone: "indigo", text: `${asm.percentage.toFixed(0)}%` }
    : asm.isPending
      ? { tone: "zinc", text: "—" }
      : { tone: "emerald", text: `${asm.percentage.toFixed(0)}%` };

  const parts = [`Max ${asm.maxMark}`, `wt ${asm.weightagePercent}%`];
  // A re-evaluated mark says so, with what VTOP posted.
  const vtopMark = (asm as { vtopMark?: number | null }).vtopMark;
  if (vtopMark != null) parts.unshift(`Revised (VTOP ${vtopMark})`);
  if (cohortStat) {
    parts.push(`μ ${cohortStat.mean.toFixed(1)}`, `σ ${cohortStat.sd.toFixed(1)}`);
  } else if (!asm.isPending) {
    parts.push(`earned ${asm.scoredWeight.toFixed(1)}`, `lost -${asm.lostWeight.toFixed(1)}`);
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative w-full flex items-center gap-3.5 py-3.5 px-4 text-left cursor-pointer min-w-0 group"
    >
      {/* A pale edge line, not an icon: it groups the half without adding a
          second colour story to a row that already has a state badge. A locked
          weightage greys the line instead of stamping a padlock on the row. The
          bar is decorative, so the kind is repeated for assistive tech. */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 ${
          freeze.frozen ? "bg-border-muted" : (ASSESSMENT_EDGE[tone] ?? "bg-border-muted")
        }`}
      />
      <span className="sr-only">
        {component === "lab" ? "Lab assessment" : "Theory assessment"}
        {freeze.frozen ? ", weightage locked" : ""}
      </span>
      <ListRowText title={asm.title} titleTooltip={asm.title} subtitle={parts.join(" · ")} />
      <span className="flex items-center gap-2.5 shrink-0">
        {/* The number is the figure itself, not a chip around it: big,
            tabular and toned, the way the academics hub reads its stats. */}
        <span
          className={`text-xl font-black font-outfit tabular-nums leading-none ${TONE_TEXT[stateBadge.tone] ?? TONE_TEXT.zinc}`}
        >
          {stateBadge.text}
        </span>
        <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* The page                                                             */
/* ------------------------------------------------------------------ */

/**
 * The predictor for a single course: one fixed stat card beside one carousel
 * stat card, then every assessment as list rows spread evenly across theory
 * and lab.
 *
 * This is the page the course subpage's "Grade Predictor" entry opens and the
 * destination the global predictor's subject list leads to — one component so
 * both places show the same numbers for the same course. It mounts nothing that
 * can add or remove subjects; that belongs to the global list, which sees every
 * course. From inside a course, the subject roster is not this page's business.
 *
 * Editing happens in bottom sheets only: a row's tap opens the mark editor,
 * a half's add button opens the add-assessment form (which can claim only the
 * weight still open — published weightages are frozen facts and the FAT's 40%
 * is reserved until VTOP publishes it). Everything the user shapes — marks,
 * regimen, target — persists per course in storage.
 *
 * Custom subjects (say, an elective VTOP does not record) still work here: a
 * page for one simply has no class id, so it shows no cohort statistics and its
 * regimen comes entirely from storage.
 */
export default function CoursePredictorPage(props: CoursePredictorPageProps) {
  // The tour wraps rather than nests: the page's hook order stays untouched
  // (its early return sits between hooks and render, so a hook consumed for
  // the tour could not live there), and the spotlight renders once, above
  // whatever the page shows — including through the actions-slot portal,
  // which keeps React-tree context.
  return (
    <PredictorTourProvider>
      <CoursePredictorPageInner {...props} />
    </PredictorTourProvider>
  );
}

interface CoursePredictorPageProps {
  course: EnrolledCourseItem;
  /** Cohort stats keyed by class id; null for custom subjects (no class id). */
  marksStats?: Record<string, any>;
  /**
   * When the parent hands this over, the page portals its square controls
   * (regimen editor + reset) into that element — the parent shell's own
   * action row, so they sit beside the back button like the curriculum
   * page's toolbar. Without it the controls stay in the page's header line.
   */
  actionsSlotRef?: RefObject<HTMLElement | null>;
  /**
   * The statistics source's current label and the cycle action, for the
   * meter card's one-tap switch (Auto → UniCC → AmazeCC).
   */
  sourceCycle?: { label: string; onCycle: () => void };
  /**
   * Both sources' numbers for this subject, as compact pills. Rendered in the
   * same wrapping row as the type/credit badges so the header stays one block
   * instead of three stacked lines on a phone.
   */
  sourceDetail?: ReactNode;
  /**
   * One column at every width. The /predictor dual pane gives this page only
   * a fraction of the viewport, and Tailwind's xl breakpoints are viewport-
   * based, so its own xl split would overflow that pane.
   */
  compact?: boolean;
}

function CoursePredictorPageInner({
  course,
  marksStats,
  actionsSlotRef,
  sourceCycle,
  sourceDetail,
  compact = false,
}: CoursePredictorPageProps) {
  const {
    config,
    updateConfig,
    reset,
    prediction,
    assessmentStats,
    classStats,
    syncedClassStats,
    classStatsOverride,
    setClassStatsOverride,
    curveEligible,
    targetScore,
    persistTargetScore,
  } = useCoursePredictionScope(course, marksStats);

  const [isRegimenEditorOpen, setIsRegimenEditorOpen] = useState(false);
  /** The assessment whose mark sheet is open, with its half's tone and
   * component — the component decides whether a FAT row is the frozen one. */
  const [sheetAsm, setSheetAsm] = useState<{
    asm: Parameters<typeof AssessmentStatRow>[0]["asm"];
    tone: "blue" | "emerald" | "violet";
    component: "theory" | "lab";
  } | null>(null);
  /** The half the add-assessment sheet targets. */
  const [addFor, setAddFor] = useState<"theory" | "lab" | null>(null);
  // The parent's action row hands over a DOM slot; refs land during the commit,
  // so the first paint falls back to the inline header line and the portal
  // adopts the row on the next tick.
  const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setActionsEl(actionsSlotRef?.current ?? null);
  }, [actionsSlotRef, course.courseCode]);

  // The tour's replay control lives in the header buttons below, and the
  // hook must sit before the early return — the wrapping provider makes the
  // context available on every render, including the one that bails out.
  const tour = usePredictorTour();

  // One definition of "embedded" gates every half-dependent surface here
  // (carousel slides, regimen tabs) — the config and the credit defaults
  // read the same helper, so the three can no longer disagree.
  const isEmbedded = isEmbeddedCourse(course.courseType, course.theoryCourse, course.labCourse);

  /** The breakdown sheet, opened by either summary card. */
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (course.releasedGrade) return <ReleasedGradePanel course={course} released={course.releasedGrade} />;
  if (!prediction) return null;

  // The page's square controls — rendered inline in the header line, or
  // portaled into the parent shell's action row when it provides the slot.
  const predictorButtons = (
    <>
      <IconButton className="relative hit-expand" onClick={() => tour.start()} title="How this page works">
        <HelpCircle className="w-4 h-4" />
      </IconButton>
      <IconButton
        className="relative hit-expand"
        onClick={() => setIsRegimenEditorOpen(true)}
        title="Edit assessment regimen"
      >
        <Sliders className="w-4 h-4" />
      </IconButton>
      <IconButton className="relative hit-expand" onClick={reset} title="Reset to VTOP marks">
        <RotateCcw className="w-4 h-4" />
      </IconButton>
    </>
  );

  // Which half's FAT the target card asks about is the half that freezes: a
  // theory-carrying course (combined included) freezes its theory FAT and
  // keeps the Lab FAT an ordinary editable row — combined courses must be
  // able to enter Lab FAT marks — while a lab-only course freezes the Lab
  // FAT. Mirrors TargetGradeSolver's `theoryStats ? theory FAT : lab FAT`.
  const frozenFatComponent: "theory" | "lab" = prediction.theoryStats ? "theory" : "lab";

  const handleUpdateScoredMark = (id: string, mark: number | null, isSimulated: boolean) => {
    const updateList = (list: any[], component: "theory" | "lab") =>
      list.map((item) => {
        // The card's own FAT is frozen at zero: no editor on this page
        // writes to it. The other component's FAT edits like any row.
        if (item.id !== id) return item;
        if (isFinalExamAssessment(item) && component === frozenFatComponent) return item;
        return {
          ...item,
          scoredMark: mark,
          isSimulated,
          status: isSimulated ? "Simulated" : mark === null ? "Pending" : item.status,
        };
      });
    updateConfig({
      ...config,
      theory: updateList(config.theory, "theory"),
      lab: updateList(config.lab, "lab"),
    });
  };

  const handleBatchSimulate = (percentage: number) => {
    const apply = (list: any[], component: "theory" | "lab") =>
      list.map((item) => {
        // Simulation fills every blank except the frozen FAT.
        if (isFinalExamAssessment(item) && component === frozenFatComponent) return item;
        if (item.scoredMark !== null && !item.isSimulated) return item;
        const simulatedMark = Math.round((percentage / 100) * item.maxMark * 10) / 10;
        return { ...item, scoredMark: simulatedMark, isSimulated: true, status: "Simulated" };
      });
    updateConfig({ ...config, theory: apply(config.theory, "theory"), lab: apply(config.lab, "lab") });
  };

  const handleClearSimulations = () => {
    const clear = (list: any[]) =>
      list.map((item) => {
        if (!item.isSimulated) return item;
        return { ...item, scoredMark: null, isSimulated: false, status: "Pending" };
      });
    updateConfig({ ...config, theory: clear(config.theory), lab: clear(config.lab) });
  };

  const handleAddAssessment = (next: {
    title: string;
    maxMark: number;
    weightagePercent: number;
    component: "theory" | "lab";
  }) => {
    const fresh = {
      id: `${next.component}-custom-${Date.now()}`,
      title: next.title,
      maxMark: next.maxMark,
      weightagePercent: next.weightagePercent,
      scoredMark: null,
      status: "Pending",
      isSimulated: false,
      component: next.component,
    };
    updateConfig({
      ...config,
      [next.component === "theory" ? "theory" : "lab"]: [
        ...(next.component === "theory" ? config.theory : config.lab),
        fresh,
      ],
    });
  };

  /* Stat pair: the fixed card carries the headline read (the predicted
     grade); the carousel cycles what feeds it — the ceiling, the pocketed
     points, the lost ones, and each half's own pace. The old hero's four
     stacked tiles were this pair read four ways. */
  const {
    currentScoredScaled,
    currentStandingPct,
    pointsLostScaled,
    maxPossibleScaled,
    pacePct,
    theoryStats,
    labStats,
    optimalGrade,
    maximisableGrade,
  } = prediction;
  // How far the pace sits from the letters either side; null when no letter
  // came from the ladder (an F from a pass condition has no "next band").
  const margin =
    optimalGrade && prediction.passIssues.length === 0 ? gradeMargin(pacePct, prediction.boundaries) : null;
  // The engine's ladder, expanded into the chart's band rows. The predicted
  // letter above is read by ceil-ing the standing onto these exact limits (the
  // same read gradeAt makes), so this chart alone justifies the letter.
  const ladderBands: LadderBand[] = (() => {
    const limits = prediction.boundaries.map((b) => b.limit);
    const [sB = 90, aB = 80, bB = 70, cB = 60, dB = 50, eB = 40] = limits;
    return [
      { grade: "S", limit: sB, width: 100 - sB, range: `≥ ${sB}` },
      { grade: "A", limit: aB, width: sB - aB, range: `≥ ${aB}` },
      { grade: "B", limit: bB, width: aB - bB, range: `≥ ${bB}` },
      { grade: "C", limit: cB, width: bB - cB, range: `≥ ${cB}` },
      { grade: "D", limit: dB, width: cB - dB, range: `≥ ${dB}` },
      { grade: "E", limit: eB, width: dB - eB, range: `≥ ${eB}` },
      { grade: "F", limit: 0, width: eB, range: `< ${eB}` },
    ];
  })();
  // The insights ring reads standing the way the marks page's Grade
  // boundaries read theirs: earned over the weight the reader has actually
  // entered (see currentStandingPct). The headline letter above stays the
  // released-pace read — carrying the pace over what's still to come is the
  // predictor's job; this ring is the "you are here" snapshot instead. It
  // reads null until anything is entered — with no marks on the page there
  // is no position to ring, and implying an F would be a lie about a course
  // nobody has touched yet.
  const enteredWeight = currentScoredScaled + pointsLostScaled;
  const hasEnteredMarks = enteredWeight > 0;
  const standingGrade = hasEnteredMarks
    ? (ladderBands.find((b) => Math.ceil(currentStandingPct) >= b.limit)?.grade ?? "F")
    : null;

  // The mark sheet must track the LIVE row, not the snapshot captured when the
  // user tapped it: every drag rewrites the config, the prediction rebuilds its
  // assessment objects, and the sheet re-binds by id — otherwise the controlled
  // slider would snap back to its open-time value and never move (the exact
  // freeze on unpublished FATs and user-added assessments, whose values only
  // ever change through this sheet).
  const markSheetAsm = sheetAsm
    ? ((theoryStats?.assessments ?? []).concat(labStats?.assessments ?? []).find((a) => a.id === sheetAsm.asm.id) ??
      null)
    : null;

  const openDetails = () => setDetailsOpen(true);

  const theoryRemaining = remainingWeightFor(config.theory);
  const labRemaining = remainingWeightFor(config.lab);
  // "Clear" is only an action while something is simulated; a permanent control
  // that usually does nothing is clutter.
  const hasSimulations = [...config.theory, ...config.lab].some((asm) => asm.isSimulated);
  // The solver renders nothing once the final exam that decides the course is
  // posted (it is a fact then, not a variable), so its section header must not
  // outlive it as an empty title.
  const solverFinalRow = prediction.theoryStats
    ? prediction.theoryStats.assessments.find((asm) => isFinalExamAssessment(asm))
    : prediction.labStats?.assessments.find((asm) => isFinalExamAssessment(asm));
  const solverAvailable = !solverFinalRow || !isAssessmentPublished(solverFinalRow);

  // The ungraded final of the half the target card solves lives in the card,
  // not in this list — and a what-if'd one follows it there, since the card's
  // slot is where it is edited now. A VTOP-POSTED final stays: a locked row
  // in the list is the honest place for a fact. The card mirrors
  // TargetGradeSolver: it solves the theory FAT whenever a theory half
  // exists, and the Lab FAT only in a lab-only course — so the Lab FAT keeps
  // its row under Lab in a mixed course, and merges into the card in a
  // lab-only one.
  const solvesLab = !theoryStats;
  const isInTargetCard = (
    asm: { title: string; scoredMark: number | null; isSimulated?: boolean },
    component: "theory" | "lab",
  ) => component === (solvesLab ? "lab" : "theory") && isFinalExamAssessment(asm) && !isAssessmentPublished(asm);
  const visibleRows = (stats: typeof theoryStats, component: "theory" | "lab") =>
    stats ? stats.assessments.filter((asm) => !isInTargetCard(asm, component)) : [];

  const totalCount = visibleRows(theoryStats, "theory").length + visibleRows(labStats, "lab").length;

  const renderHalf = (
    tone: "blue" | "emerald" | "violet",
    label: string,
    component: "theory" | "lab",
    stats: typeof theoryStats,
    dotClass: string,
    remaining: number,
  ) => {
    if (!stats || stats.assessments.length === 0) return null;
    const rows = visibleRows(stats, component);
    return (
      <div className="space-y-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0 px-1 pb-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full ${dotClass} shrink-0`} />
            <h4 className="text-xs font-bold text-text-heading font-display uppercase tracking-wider truncate">
              {label} ({rows.length})
            </h4>
          </div>
          <div className="text-xs font-bold text-text-secondary shrink-0">
            <strong className="text-text-heading">{stats.scoredWeight.toFixed(1)}</strong>
            {" / "}
            {stats.totalWeightConfigured} wt
          </div>
        </div>
        <ListShell>
          {rows.map((asm) => (
            <AssessmentStatRow
              key={asm.id}
              asm={asm}
              tone={tone}
              component={component}
              cohortStat={
                assessmentStats?.[assessmentStatsKey(component, asm.title)] ?? assessmentStats?.[asm.title] ?? null
              }
              onOpen={() => setSheetAsm({ asm, tone, component })}
            />
          ))}
          {/* Unreleased weight is not a missing row but a missing fact: the
              half still carries weight VTOP has not published (the FAT's
              reserved share, an assessment never announced), so the prediction
              covers less than the whole course. It reads as one more entry in
              the same row language, in the warning colour that keeps it
              honest — rather than a control floating in the header, which
              claimed the weight was merely absent rather than unknowable.
              Tapping it opens the add form for exactly the weight still open. */}
          {remaining > 0 ? (
            <button
              type="button"
              onClick={() => setAddFor(component)}
              title={`Add an assessment — ${remaining} weightage points still open`}
              className="w-full flex items-center gap-3.5 py-3.5 px-4 text-left cursor-pointer min-w-0 group"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border-2 border-dashed border-border-ink bg-warning-surface text-warning-foreground">
                <Plus className="h-4.5 w-4.5" />
              </span>
              <ListRowText
                title="Add assessment"
                titleTooltip="Add an assessment"
                subtitle={
                  <span className="text-warning-foreground font-semibold">
                    {remaining} weightage points not yet released on VTOP, so grade prediction is limited
                  </span>
                }
              />
              <span className="flex items-center gap-2 shrink-0">
                <ToneBadge tone="amber" size="sm">
                  +{remaining} wt
                </ToneBadge>
                <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" />
              </span>
            </button>
          ) : null}
        </ListShell>
      </div>
    );
  };

  return (
    <div className="w-full space-y-7">
      {/* The type/credit facts live in the PageShell subtitle now, so only the
          controls remain here before they portal into the parent's action row. */}
      {actionsEl ? null : <div className="flex items-center justify-end gap-2 min-w-0">{predictorButtons}</div>}

      {/* One column through lg (the phone reading order), then the FFCS
          planner's desktop split: the working column at 2fr beside a 360px-min
          reference rail from xl, top-aligned so the shorter side ends where
          its content does. */}
      <div
        className={
          compact || !SHOW_GRADE_INSIGHTS
            ? "grid grid-cols-1 gap-5"
            : "grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(360px,1fr)] xl:items-start"
        }
      >
        <div className="space-y-7 min-w-0">
          {/* The pair and the meter that explains it read as one block; the
              sections after keep the wider rhythm. */}
          <div className="space-y-3">
            {/* One fixed stat card, one carousel stat card — the list page's
          side-by-side pair. */}
            <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4" data-tour-id="predictor-stats">
              {/* Both cards open the same breakdown sheet. */}
              {/* The meter below already carries the predicted letter and the
                mark, so the pair spends its two slots on reads it cannot
                show: the ceiling still reachable, and the climb to the next
                letter. */}
              <button
                type="button"
                onClick={openDetails}
                aria-label="Open the grade breakdown"
                className="h-full min-w-0 text-left cursor-pointer transition-transform active:scale-[0.99]"
              >
                <StatTile
                  label="Maximisable"
                  value={maximisableGrade.letter}
                  tone={maximisableGrade.tone}
                  sub={`Max ${maxPossibleScaled.toFixed(1)} / 100`}
                  badge="Ceiling"
                  height="h-full min-h-28"
                  wrapSub
                />
              </button>
              <button
                type="button"
                onClick={openDetails}
                aria-label="Open the grade breakdown"
                className="h-full min-w-0 text-left cursor-pointer transition-transform active:scale-[0.99]"
              >
                <StatTile
                  label="Next grade"
                  value={margin?.next ? `+${(margin.toNext ?? 0).toFixed(1)}` : margin ? "Top" : "—"}
                  tone="cyan"
                  sub={margin?.next ? `points for ${margin.next}` : margin ? "already at S" : "enter a mark first"}
                  height="h-full min-h-28"
                  wrapSub
                />
              </button>
            </div>

            {/* The meter sits on the page, not only in the phone sheet: the
              bands are the same engine ladder, and the button cycles which
              server's statistics they are drawn from. */}
            <SubjectMeterCard
              prediction={prediction}
              classStats={classStats}
              courseType={course.courseType}
              sourceCycle={sourceCycle}
            />
          </div>

          {/* Pass conditions the letter alone cannot explain (§9.4, §9.6, §9.7):
          when one applies, the F or N above comes from here, not the ladder. */}
          {prediction.passIssues.length > 0 && (
            <div className="space-y-1.5">
              {prediction.passIssues.map((issue) => (
                <p
                  key={issue.code}
                  className={`flex items-start gap-2 text-sm text-pretty leading-relaxed font-medium ${
                    issue.certain ? "text-danger-foreground" : "text-warning-foreground"
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{issue.message}</span>
                </p>
              ))}
            </div>
          )}

          {/* "What do I need in the FAT?" is the question this page exists to
          answer, so the solver sits with the standing, not eight sections
          down. Assessments follow — they are the inputs its answer needs. */}
          {solverAvailable ? (
            <div className="space-y-3" data-tour-id="predictor-target">
              <SectionHeader icon={Sliders} title="Target grade & FAT solver" />
              <div className="overflow-hidden">
                <TargetGradeSolver
                  prediction={prediction}
                  savedTargetScore={targetScore}
                  onPersistTargetScore={persistTargetScore}
                />
              </div>
            </div>
          ) : null}

          {isRegimenEditorOpen && (
            <AssessmentRegimenEditor
              courseCode={course.courseCode}
              isEmbedded={isEmbedded}
              theoryAssessments={config.theory}
              labAssessments={config.lab}
              theoryCredits={config.theoryCredits}
              labCredits={config.labCredits}
              onUpdateAssessments={(theory, lab, theoryCreds, labCreds) =>
                updateConfig({
                  theory,
                  lab,
                  theoryCredits: theoryCreds ?? config.theoryCredits,
                  labCredits: labCreds ?? config.labCredits,
                })
              }
              onClose={() => setIsRegimenEditorOpen(false)}
            />
          )}

          {/* Assessments — the outer list's row language, theory and lab taking
          an even share. Tapping a row opens the mark sheet; a half's Add opens
          the add form for the weight still open. Every edit — marks, regimen,
          add — is a bottom sheet. */}
          <div className="space-y-4" data-tour-id="predictor-assessments">
            <SectionHeader
              icon={Zap}
              title="Assessments"
              count={totalCount}
              right={
                hasSimulations ? (
                  <GhostButton onClick={handleClearSimulations} title="Clear all simulated marks">
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear
                  </GhostButton>
                ) : null
              }
            />
            <p className="px-1 -mt-1 text-xs leading-relaxed text-text-secondary dark:text-text-muted font-medium">
              Tap a test to edit its mark. Locked rows are posted by faculty.
            </p>

            {/* The batch simulations are one tap away, not behind a menu:
                four chips that fill every blank except the frozen FAT. */}
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1 items-center">
              {[
                {
                  pct: 100,
                  tone: "text-success-foreground dark:text-success-foreground hover:bg-success-surface border-border-ink",
                },
                { pct: 90, tone: "text-text-primary dark:text-text-primary hover:bg-secondary border-border-muted" },
                { pct: 80, tone: "text-text-primary dark:text-text-primary hover:bg-secondary border-border-muted" },
                {
                  pct: 50,
                  tone: "text-warning-foreground dark:text-warning-foreground hover:bg-warning-surface border-border-ink",
                },
              ].map(({ pct, tone }) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handleBatchSimulate(pct)}
                  className={`shrink-0 px-2.5 py-1.5 min-h-11 rounded-xl bg-surface dark:bg-surface-secondary ${tone} text-xs font-bold border cursor-pointer shadow-3xs whitespace-nowrap transition-colors hover:text-current active:bg-surface-secondary`}
                >
                  All {pct}%
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              {renderHalf("blue", "Theory", "theory", theoryStats, "bg-teal", theoryRemaining)}
              {renderHalf("emerald", "Lab", "lab", labStats, "bg-mint", labRemaining)}
            </div>
          </div>
        </div>

        {/* Parked at the product owner's request: the ladder playground is kept
            in code behind SHOW_GRADE_INSIGHTS so it can come back, but it no
            longer takes a column or a scroll. */}
        {SHOW_GRADE_INSIGHTS ? (
          <aside className="min-w-0">
            <div className="space-y-3" data-tour-id="predictor-ladder">
              <SectionHeader
                icon={Gauge}
                title="Grade boundaries"
                count={ladderBands.length}
                right={
                  <ToneBadge tone="blue" size="sm">
                    Beta
                  </ToneBadge>
                }
              />
              <div className="space-y-3">
                {!prediction.isCurved && (
                  <p className="flex items-start gap-2 px-1 text-xs font-medium text-text-secondary dark:text-text-muted">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-px text-success-foreground" aria-hidden="true" />
                    <span>Absolute grading: fixed percentage boundaries, not the class curve.</span>
                  </p>
                )}
                {/* Not dimmed while awaiting class data: the curve editor lives in
              this card and must not read as disabled. */}
                <div className="rounded-2xl border border-border-muted dark:border-border card-surface px-4 py-4 space-y-3">
                  {/* The marks page's in-card stats line: dose · μ · σ above the bar —
                  or the reader's own numbers, when they have set them. Shown on
                  every curve-eligible course, so a course still short of
                  classmates says how short, and offers the manual curve. */}
                  {curveEligible && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-2 text-xs font-medium text-text-secondary dark:text-text-muted flex-wrap">
                        <ToneDot
                          tone={
                            !prediction.isCurved
                              ? "zinc"
                              : classStats?.manual
                                ? "indigo"
                                : isEarlyEstimate(classStats)
                                  ? "amber"
                                  : "emerald"
                          }
                        />
                        {prediction.isCurved && classStats ? (
                          <span>
                            {classStats.manual ? (
                              <span className="font-bold text-text-heading">Your numbers</span>
                            ) : (
                              <>
                                <span className="font-bold text-text-heading">{classStats.count}</span>{" "}
                                {classStats.count === 1 ? "peer" : "peers"}
                              </>
                            )}
                            <span aria-hidden="true"> · </span>μ{" "}
                            <span className="font-bold text-text-heading">{classStats.mean.toFixed(1)}</span>
                            <span aria-hidden="true"> · </span>σ{" "}
                            <span className="font-bold text-text-heading">
                              {(effectiveClassStats(classStats)?.sd ?? classStats.sd).toFixed(1)}
                            </span>
                            {isEarlyEstimate(classStats) ? <span> · early estimate</span> : null}
                          </span>
                        ) : syncedClassStats && syncedClassStats.count > 0 ? (
                          <span>
                            Only {syncedClassStats.count} {syncedClassStats.count === 1 ? "peer" : "peers"} so far — the
                            curve needs {MIN_CURVE_SAMPLE}+, showing default bands
                          </span>
                        ) : (
                          <span>No class data yet — showing default bands</span>
                        )}
                      </p>
                      <ClassCurveEditor
                        key={classStatsOverride ? `${classStatsOverride.mean}-${classStatsOverride.sd}` : "synced"}
                        synced={syncedClassStats}
                        override={classStatsOverride}
                        onChange={setClassStatsOverride}
                      />
                    </div>
                  )}
                  <GradeLadderChart
                    bands={ladderBands}
                    standingGrade={standingGrade}
                    currentPct={hasEnteredMarks ? currentStandingPct : null}
                  />
                  <p className="text-xs leading-relaxed text-text-secondary dark:text-text-muted font-medium">
                    Your marks scaled to 100. The predicted letter is the released pace carried over the weight still to
                    come.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      {/* The one generic warning, at the page's end: the specifics above
          (pass conditions, bands) already say what each number is. */}
      <p className="flex items-start gap-2 px-1 text-xs text-pretty leading-relaxed text-warning-foreground dark:text-warning-foreground font-medium">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
        <span>
          <strong className="font-bold">Just a prediction.</strong> Based on marks you entered, not an official result —
          your actual grade may differ.
        </span>
      </p>

      {/* Sheets — the one route in and out of assessment editing. The mark
          sheet binds the live assessment (resolved by id from the current
          prediction), so drags apply as they move. */}
      {sheetAsm && markSheetAsm ? (
        <AssessmentMarkSheet
          asm={markSheetAsm as any}
          tone={sheetAsm.tone}
          cohortStat={
            assessmentStats?.[assessmentStatsKey(sheetAsm.component, markSheetAsm.title)] ??
            assessmentStats?.[markSheetAsm.title] ??
            null
          }
          fatFrozen={sheetAsm.component === frozenFatComponent && isFinalExamAssessment(markSheetAsm)}
          onClose={() => setSheetAsm(null)}
          onUpdateScoredMark={handleUpdateScoredMark}
        />
      ) : null}
      {addFor ? (
        <AddAssessmentSheet
          component={addFor}
          remaining={addFor === "theory" ? theoryRemaining : labRemaining}
          onAdd={handleAddAssessment}
          onClose={() => setAddFor(null)}
        />
      ) : null}
      <AnimatePresence>
        {detailsOpen ? (
          <PredictionDetailsSheet
            course={course}
            prediction={prediction}
            classStats={classStats}
            sourceDetail={sourceDetail}
            onClose={() => setDetailsOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      {actionsEl ? createPortal(predictorButtons, actionsEl) : null}
    </div>
  );
}
