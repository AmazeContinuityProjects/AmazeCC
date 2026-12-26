"use client";
import { formatPercent } from "@/lib/percent";
import { cn } from "@/lib/utils";
import SelectField from "../shared/primitives/SelectField";
import { assignCourseAccents, courseAccent } from "@/lib/courseColors";
import { haptic } from "@/lib/haptics";

import { useState, useMemo, useCallback, useRef } from "react";
import { useSetAtom, useAtomValue } from "jotai";
import { unifiedAcademicsAtom } from "@/store";
import type { NormalizedCourse } from "@/types/course";
import { normalizeCourse } from "@/lib/courseNormalizer";
import { EmptyPanel, GhostButton, ListShell, PageShell } from "../shared/primitives";
import { SEARCH_FIELD, TILE_CARD } from "@/lib/uiTokens";
import { getTargetAttendancePct, settingsAtom } from "@/store/settingsAtoms";
import {
  buildEffectiveDayMap,
  courseCeiling,
  courseLockDate,
  courseMeetingDates,
  dayKey,
  gridCeiling,
  isLabCourse,
  isProjectableCourse,
  lockDateFor,
  projectCourse,
  skipCountFor,
  skipSetFor,
  summarisePredictionRows,
  toggleCourseSkip,
  CAT_LOCK_OFFSET_DAYS,
  type CourseDateSkips,
  type DayStates,
  type SimulationMode,
} from "@/lib/attendancePredictor";
import { Calendar, ChevronLeft, ChevronRight, RotateCcw, Search, BookOpen, Snowflake } from "lucide-react";
import { clickable } from "@/lib/a11y";

/** The four attendance targets the picker offers, and their option values. */
const THRESHOLD_OPTIONS = [75, 80, 85, 90] as const;
type TargetThresholdOption = `${(typeof THRESHOLD_OPTIONS)[number]}`;

type FilterType = "all" | "safe" | "risk" | "theory" | "lab";

/** `5 Aug`, the form a milestone date reads well in. */
function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** One course row: the raw attendance record plus its projection. */
type Prediction = any & {
  currentAttended: number;
  currentTotal: number;
  currentPct: number;
  futureClasses: number;
  missedClasses: number;
  predictedAttended: number;
  predictedTotal: number;
  predictedPct: number;
  deltaPct: number;
  safeBunks: number;
  classesNeeded: number;
  isLab: boolean;
  meetingDays: string[];
  skippedCount: number;
  locked: boolean;
  lockDate: Date | null;
  ceiling: Date | null;
};

interface CalendarEvent {
  text: string;
  type: "working" | "holiday";
  color: string;
  category?: string;
}

interface CalendarDay {
  date: Date;
  weekday: string;
  month: string;
  year: number;
  events?: CalendarEvent[];
}

interface OverallAttendancePredictorProps {
  attendanceData?: (NormalizedCourse | any)[];
  analyzeCalendars?: any[];
  dayCardsMap?: Record<string, any[]>;
  impDates?: {
    cat1Date?: Date | null;
    cat2Date?: Date | null;
    lidLabDate?: Date | null;
    lidTheoryDate?: Date | null;
  };
  isDayscholarWithBus?: boolean;
  onBack?: () => void;
  decimalValues?: boolean;
}

/**
 * Owner and team review: the controls repeated the same heavy card edge, so
 * this screen uses a thin border and no shadow, and its dropdowns and What-if
 * chips take a serif face (Georgia/Cambria, system fonts, nothing to load)
 * so they read apart from the course cards.
 */
const THIN_TRIGGER =
  "[&>button:first-child]:border [&>button:first-child]:border-border-muted [&>button:first-child]:shadow-none [&>button:first-child]:font-label";
/** Target and Count until read in the regular font (team review 2026-12-20). */
const THIN_TRIGGER_SANS =
  "w-full [&>button:first-child]:w-full [&>button:first-child]:border [&>button:first-child]:border-border-muted [&>button:first-child]:shadow-none [&>button:first-child]:font-sans";
/** The "All courses" filter: same, with the value in ochre (dark ochre on light). */
const FILTER_TRIGGER = `${THIN_TRIGGER} [&>button:first-child]:text-warning-foreground`;
const WHAT_IF_CHIP =
  "min-h-11 rounded-[8px] border px-3.5 font-label text-sm font-semibold brutal-press cursor-pointer";

/** Some calendars already put the year in `month` ("NOVEMBER 2026"); add it only when missing. */
function monthLabel(d: { month: string; year: string | number }): string {
  return String(d.month).includes(String(d.year)) ? String(d.month) : `${d.month} ${d.year}`;
}

export default function OverallAttendancePredictor({
  attendanceData,
  analyzeCalendars = [],
  dayCardsMap = {},
  impDates = {},
  isDayscholarWithBus = false,
  onBack,
  decimalValues = false,
}: OverallAttendancePredictorProps) {
  const setSettings = useSetAtom(settingsAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);

  const normalizedAttendance = useMemo(() => {
    const list = attendanceData && attendanceData.length > 0 ? attendanceData : unifiedAcademics?.courses || [];
    return list.map((c: any) => {
      const norm = normalizeCourse(c);
      return {
        ...c,
        ...norm,
        courseCode: norm.code || c.courseCode || c.code || "",
        courseTitle: norm.title || c.courseTitle || c.title || "",
        slotName: norm.slotDisplay || c.slotName || (norm.slots ? norm.slots.join("+") : ""),
        slotVenue: norm.venue || c.slotVenue || "",
        faculty:
          typeof c.faculty === "object"
            ? c.faculty?.raw || c.faculty?.name || ""
            : c.faculty || norm.faculty?.raw || norm.faculty?.name || "",
        attendedClasses: norm.attendance?.attendedClasses ?? c.attendedClasses ?? 0,
        totalClasses: norm.attendance?.totalClasses ?? c.totalClasses ?? 0,
        attendancePercentage: norm.attendance?.attendancePercentageFormatted ?? c.attendancePercentage ?? "0%",
      };
    });
  }, [attendanceData, unifiedAcademics]);
  /**
   * The course whose date skipper is expanded.
   *
   * One at a time, and it expands *in place* rather than navigating: the menu
   * rows are the "Course sections" pattern from the course subpage overview, and
   * a row that swapped the page out from under itself would lose the reader's
   * place in the list.
   */
  const [openSubject, setOpenSubject] = useState<Prediction | null>(null);

  // Target threshold state (default from localStorage or bus status)
  const [targetThreshold, setTargetThreshold] = useState<number>(() =>
    getTargetAttendancePct(isDayscholarWithBus ? 85 : 75),
  );

  // Simulation mode: "CAT1" | "CAT2" | "LID" | "ALL"
  // The default follows the dates until the student picks one: read only once,
  // it stuck on LID whenever this page opened before the calendar had loaded.
  const [pickedMode, setMode] = useState<SimulationMode | null>(null);
  const rightNow = new Date();
  const defaultMode: SimulationMode =
    impDates.cat1Date && impDates.cat1Date > rightNow
      ? "CAT1"
      : impDates.cat2Date && impDates.cat2Date > rightNow
        ? "CAT2"
        : "LID";
  const mode = pickedMode ?? defaultMode;

  // Date States: timestamp -> 0 (Attending), 1 (Absent / Bunked), 2 (Off / Holiday)
  const [dateStates, setDateStates] = useState<DayStates>({});
  /**
   * Dates skipped for one subject only, keyed `courseCode -> timestamp -> true`.
   *
   * Separate from `dateStates` on purpose: the global toggle says "I am away all
   * day", this says "I am away from *this* course on this date", which is the
   * situation that actually comes up - a placement interview costs you Data
   * Structures and nothing else on the timetable.
   */
  const [courseSkips, setCourseSkips] = useState<CourseDateSkips>({});
  const [predictionView, setPredictionView] = useState<"date" | "count">("date");
  const [countCourseIndex, setCountCourseIndex] = useState("0");
  const [skipCountInput, setSkipCountInput] = useState("0");
  const countMode = predictionView === "count";
  const skipCount = /^\d+$/.test(skipCountInput) ? Number(skipCountInput) : NaN;
  // Active calendar month index
  const [monthIdx, setMonthIdx] = useState<number>(0);
  const swipeStart = useRef<number | null>(null);
  // Search and Filter
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [filterType, setFilterType] = useState<FilterType>("all");

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // Normalize all calendar working days from analyzeCalendars
  const allWorkingDays = useMemo<CalendarDay[]>(() => {
    if (!Array.isArray(analyzeCalendars) || analyzeCalendars.length === 0) return [];

    const monthNames = [
      "january",
      "february",
      "march",
      "april",
      "may",
      "june",
      "july",
      "august",
      "september",
      "october",
      "november",
      "december",
    ];

    return analyzeCalendars.flatMap((monthObj) => {
      const monthStr = monthObj.month?.toLowerCase() || "";
      // VTOP sends the year inside the month string ("JULY 2026") and leaves
      // `year` undefined, so reading it off the string is the only thing that
      // survives a calendar fetched for a different year than the one we are in.
      const year = Number(monthStr.split(" ").pop()) || monthObj.year || new Date().getFullYear();
      const foundMonth = monthNames.find((m) => monthStr.includes(m));
      const mIndex = foundMonth ? monthNames.indexOf(foundMonth) : -1;

      return (monthObj.days || [])
        .filter((d: any) => d.type?.toLowerCase() === "working")
        .map((d: any) => {
          const dateObj = mIndex === -1 ? null : new Date(year, mIndex, d.date);
          if (!dateObj || dateObj < today) return null;
          return {
            date: dateObj,
            weekday: d.weekday || "",
            month: monthObj.month || "",
            year: monthObj.year || year,
            events: d.events || [],
          };
        })
        .filter(Boolean) as CalendarDay[];
    });
  }, [analyzeCalendars, today]);

  /**
   * `dayKey -> the weekday students actually follow that date`.
   *
   * Built once here rather than inside each of the two counting helpers, which
   * between them rebuilt it four times over.
   */
  const effectiveDayMap = useMemo(() => buildEffectiveDayMap(allWorkingDays), [allWorkingDays]);

  /**
   * How far the shared month grid may page: the latest ceiling any course has.
   *
   * Each course still gets its own ceiling in the arithmetic below - lab stops
   * at LID Lab and theory at LID Theory - but one grid can only show one window.
   */
  const cutoffDate = useMemo(() => gridCeiling(mode, impDates), [mode, impDates]);

  // Pages for the month switcher. A month with only a few class days left
  // (end of term, before a break) shares its page with the next month:
  // one lone day in a month-sized grid read as a broken, empty card.
  const monthPages = useMemo(() => {
    const counts = new Map<string, number>();
    allWorkingDays.forEach((d) => {
      if (!d?.date || (cutoffDate && d.date > cutoffDate)) return;
      const key = monthLabel(d);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    const months = Array.from(counts.keys());
    const pages: { label: string; months: string[] }[] = [];
    for (let i = 0; i < months.length; i++) {
      const group = [months[i]];
      if ((counts.get(months[i]) ?? 0) < 7 && i + 1 < months.length) group.push(months[++i]);
      pages.push({ label: group.join(" – "), months: group });
    }
    return pages;
  }, [allWorkingDays, cutoffDate]);
  const monthsAvailable = useMemo(() => monthPages.map((p) => p.label), [monthPages]);

  const currentPage = monthPages[monthIdx] ?? monthPages[0];
  const currentMonth = currentPage?.label ?? "";

  // Visible working days for the selected page & cutoff
  const visibleMonthDays = useMemo(() => {
    const months = new Set(currentPage?.months ?? []);
    return allWorkingDays.filter((d) => {
      if (!d || !d.date) return false;
      if (!months.has(monthLabel(d))) return false;
      if (cutoffDate && d.date > cutoffDate) return false;
      return true;
    });
  }, [allWorkingDays, currentPage, cutoffDate]);

  /** Whole-day toggle: present -> absent -> off. */
  const toggleDayState = useCallback((date: Date) => {
    haptic();
    const time = date.getTime();
    setDateStates((prev) => {
      const nextState = ((prev[time] ?? 0) + 1) % 3;
      return { ...prev, [time]: nextState };
    });
  }, []);

  /** Skip or un-skip one date for one subject. */
  const toggleSubjectSkip = useCallback((courseCode: string, date: Date) => {
    haptic();
    const time = date.getTime();
    setCourseSkips((prev) => toggleCourseSkip(prev, courseCode, time));
  }, []);

  // Reset all simulation overrides
  const handleResetAll = useCallback(() => {
    setDateStates({});
    setCourseSkips({});
    setOpenSubject(null);
  }, []);

  // Quick Action: Mark all upcoming Fridays as absent
  const handleAttendAll = useCallback(() => {
    const newStates = { ...dateStates };
    allWorkingDays.forEach((d) => {
      if (!cutoffDate || d.date <= cutoffDate) {
        newStates[d.date.getTime()] = 0;
      }
    });
    setDateStates(newStates);
    setCourseSkips({});
  }, [allWorkingDays, cutoffDate, dateStates]);

  // Main Course-by-Course Attendance Predictions
  const predictions: Prediction[] = useMemo(() => {
    const validCourses = normalizedAttendance.filter((c) => isProjectableCourse(c));

    return validCourses.map((c, index) => {
      const isLab = isLabCourse(c);
      const ceiling = courseCeiling(mode, isLab, impDates);
      const lockDate = courseLockDate(mode, isLab, impDates);

      const result = projectCourse({
        course: c,
        dayCardsMap,
        workingDays: allWorkingDays,
        effectiveMap: effectiveDayMap,
        dateStates,
        skips: skipSetFor(courseSkips, c.courseCode),
        skipCount: countMode ? (String(index) === countCourseIndex ? skipCount : 0) : undefined,
        ceiling,
        lockDate,
        threshold: targetThreshold,
      });

      return {
        ...c,
        currentAttended: result.attended,
        currentTotal: result.total,
        currentPct: result.currentPct,
        futureClasses: result.futureDays,
        missedClasses: result.missedDays,
        predictedAttended: result.predictedAttended,
        predictedTotal: result.predictedTotal,
        predictedPct: result.predictedPct,
        deltaPct: result.deltaPct,
        safeBunks: result.safeBunks,
        classesNeeded: result.classesNeeded,
        isLab: result.isLab,
        meetingDays: result.meetingDays,
        skippedCount: skipCountFor(courseSkips, c.courseCode),
        /** Whether this course's attendance is already frozen. */
        locked: Boolean(lockDate && lockDate <= today),
        lockDate,
        ceiling,
      };
    });
  }, [
    normalizedAttendance,
    mode,
    impDates,
    allWorkingDays,
    effectiveDayMap,
    dayCardsMap,
    dateStates,
    courseSkips,
    targetThreshold,
    today,
    countMode,
    countCourseIndex,
    skipCount,
  ]);

  const overallStats = useMemo(
    () => summarisePredictionRows(predictions, targetThreshold),
    [predictions, targetThreshold],
  );

  // Below target today, before anything is simulated: the same number Home shows.
  const atRiskNow = useMemo(
    () => predictions.filter((p) => p.currentTotal > 0 && p.currentPct < targetThreshold).length,
    [predictions, targetThreshold],
  );

  // Working days still ahead inside the selected window.
  const totalRemainingWorkingDays = useMemo(
    () => allWorkingDays.filter((d) => !cutoffDate || d.date <= cutoffDate).length,
    [allWorkingDays, cutoffDate],
  );

  // One distinct colour per course over the whole list (not just the filtered rows).
  useMemo(() => assignCourseAccents(predictions.map((p) => p.courseCode)), [predictions]);

  // Filtered courses based on search and status filter
  const filteredCourses = useMemo(() => {
    return predictions.filter((p) => {
      const facultyStr = typeof p.faculty === "object" ? p.faculty?.name || p.faculty?.raw || "" : p.faculty || "";
      const matchesSearch =
        p.courseCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.courseTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        facultyStr.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      if (filterType === "safe") return p.predictedPct >= targetThreshold;
      if (filterType === "risk") return p.predictedPct < targetThreshold;
      if (filterType === "theory") return !p.isLab;
      if (filterType === "lab") return p.isLab;
      return true;
    });
  }, [predictions, searchTerm, filterType, targetThreshold]);

  // Milestone button options. The date shown is the last day attendance can
  // still move in that mode, which is three days before a CAT. The dependency
  // list uses the four date values rather than the `impDates` object: callers
  // build that object inline, so keying on the object would recompute this —
  // and every summary slide downstream of `activeMilestone` — on every render.
  const { cat1Date, cat2Date, lidLabDate, lidTheoryDate } = impDates;
  const milestoneOptions = useMemo(() => {
    const now = new Date();
    return [
      {
        id: "CAT1" as SimulationMode,
        label: "Till CAT I",
        lockLabel: "3 days before CAT I",
        date: lockDateFor(cat1Date, CAT_LOCK_OFFSET_DAYS),
        available: !cat1Date || cat1Date > now,
      },
      {
        id: "CAT2" as SimulationMode,
        label: "Till CAT II",
        lockLabel: "3 days before CAT II",
        date: lockDateFor(cat2Date, CAT_LOCK_OFFSET_DAYS),
        available: !cat2Date || cat2Date > now,
      },
      {
        id: "LID" as SimulationMode,
        label: "Till LID",
        lockLabel: "Lab and theory lock separately",
        date: lidTheoryDate || lidLabDate,
        available: true,
      },
      {
        id: "ALL" as SimulationMode,
        label: "All Days",
        lockLabel: "Bounded by the last instructional day",
        date: null,
        available: true,
      },
    ];
  }, [cat1Date, cat2Date, lidLabDate, lidTheoryDate]);

  const activeMilestone = useMemo(
    () => milestoneOptions.find((o) => o.id === mode) ?? milestoneOptions[0],
    [milestoneOptions, mode],
  );

  // The next window, when class days exist after this one's cut-off.
  const laterWindow = useMemo(() => {
    if (!cutoffDate) return null;
    if (!allWorkingDays.some((d) => d?.date && d.date > cutoffDate)) return null;
    const order: SimulationMode[] = ["CAT1", "CAT2", "LID"];
    const next = order
      .slice(order.indexOf(mode) + 1)
      .map((id) => milestoneOptions.find((o) => o.id === id))
      .find((o) => o?.available);
    if (!next) return null;
    return {
      mode: next.id,
      label: next.label.replace(/^Till /, ""),
      after: cutoffDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    };
  }, [cutoffDate, allWorkingDays, mode, milestoneOptions]);

  const countCourse = predictions[Number(countCourseIndex)];
  const countInputError = !Number.isSafeInteger(skipCount)
    ? "Enter a whole number of zero or more."
    : countCourse && skipCount > countCourse.futureClasses
      ? `Only ${countCourse.futureClasses} ${countCourse.isLab ? "lab sessions" : "classes"} remain in this window.`
      : null;
  const lockedNow = predictions.filter((p) => p.locked).length;

  const dateSimulation = !countMode && (
    <>
      {/* What if: two short actions on one line (owner: "Skip N classes",
          concise; the Fridays preset went, a day tap does the same). */}
      <div className="-mt-1 flex flex-wrap items-center gap-2 px-1">
        <span className="font-label text-xs font-semibold text-text-muted">What if</span>
        <button
          type="button"
          onClick={() => {
            haptic();
            handleAttendAll();
          }}
          className={`${WHAT_IF_CHIP} border-success-foreground/50 bg-success-surface text-success-foreground`}
        >
          Attend all
        </button>
        <button
          type="button"
          onClick={() => {
            haptic();
            setPredictionView("count");
          }}
          className={`${WHAT_IF_CHIP} border-warning-foreground/50 bg-warning-surface text-warning-foreground`}
        >
          Skip N classes
        </button>
      </div>

      {/* ── INTERACTIVE CALENDAR SIMULATOR SECTION ── */}
      {/* Hidden when no working days remain (a big empty box otherwise). */}
      {totalRemainingWorkingDays > 0 && (
        <div className={`${TILE_CARD} p-5 space-y-4`}>
          {/* Header: what it is, then the month with arrows (swipe works too). */}
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 font-label text-sm font-bold text-text-heading">
                  <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  Day by day
                </h3>
                <p className="mt-0.5 text-xs font-medium text-text-muted">Tap a day: present, absent, off.</p>
              </div>
              {monthsAvailable.length > 1 ? (
                <div className="flex shrink-0 items-center rounded-[10px] border border-border-muted">
                  <button
                    type="button"
                    aria-label="Previous month"
                    disabled={monthIdx === 0}
                    onClick={() => setMonthIdx((i) => Math.max(0, i - 1))}
                    className="flex h-11 w-10 cursor-pointer items-center justify-center text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="h-6 w-px bg-border-muted" aria-hidden />
                  <button
                    type="button"
                    aria-label="Next month"
                    disabled={monthIdx >= monthsAvailable.length - 1}
                    onClick={() => setMonthIdx((i) => Math.min(monthsAvailable.length - 1, i + 1))}
                    className="flex h-11 w-10 cursor-pointer items-center justify-center text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>
            {currentMonth ? (
              <p className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-secondary">
                {currentMonth}
                {monthsAvailable.length > 1 ? (
                  <span className="font-normal normal-case tracking-normal text-text-muted">
                    {" "}
                    · {monthIdx + 1} of {monthsAvailable.length}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>

          {/* Working Days Grid for the selected month */}
          {visibleMonthDays.length === 0 ? (
            <div className="text-center py-8 text-xs font-bold text-text-muted">
              No working days scheduled in {currentMonth} for the selected milestone.
            </div>
          ) : (
            <div
              className="grid grid-cols-4 gap-2 sm:grid-cols-7 md:grid-cols-8"
              // Swipe left/right for the next/previous month (team review).
              onTouchStart={(e) => {
                swipeStart.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const start = swipeStart.current;
                swipeStart.current = null;
                const end = e.changedTouches[0]?.clientX;
                if (start == null || end == null || Math.abs(end - start) < 50) return;
                if (end < start) setMonthIdx((i) => Math.min(monthsAvailable.length - 1, i + 1));
                else setMonthIdx((i) => Math.max(0, i - 1));
              }}
            >
              {visibleMonthDays.map((d, i) => {
                const time = d.date.getTime();
                const state = dateStates[time] ?? 0;

                const isToday = d.date.toDateString() === today.toDateString();
                const dateNumber = d.date.getDate();
                const shortWeekday =
                  d.weekday?.slice(0, 3).toUpperCase() ||
                  d.date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();

                // Classes scheduled that weekday. A published day order means the
                // real weekday's cards apply, which the raw weekday lookup misses.
                const effWeekday = effectiveDayMap.get(dayKey(d.date)) || shortWeekday;
                const dayCards = dayCardsMap[effWeekday] || [];
                const classCount = dayCards.length;

                return (
                  <div
                    key={time || i}
                    {...clickable(() => toggleDayState(d.date))}
                    aria-pressed={state === 1}
                    className={`group relative flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-[10px] border text-center transition-all duration-200 cursor-pointer select-none ${
                      state === 1
                        ? "bg-danger-surface text-danger-foreground border-danger"
                        : state === 2
                          ? "bg-surface-secondary text-text-muted border-dashed border-border-muted"
                          : isToday
                            ? "bg-success-surface text-success-foreground border-success"
                            : "bg-surface text-text-primary border-border-muted hover:border-border-ink"
                    }`}
                  >
                    <span className="font-label text-xs font-bold leading-none opacity-80">{shortWeekday}</span>
                    {/* One line: date and its count (owner: "Mon / 4 (4cl)", no tall cards). */}
                    <span className="flex items-baseline gap-1 leading-none">
                      <span className="text-base font-bold tabular-nums">{dateNumber}</span>
                      <span className="text-xs font-semibold opacity-80">
                        {state === 1 ? "Absent" : state === 2 ? "Off" : `${classCount}cl`}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Key: one quiet line, same swatches as the cells. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[4px] border border-border-muted bg-surface" aria-hidden />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[4px] border border-danger bg-danger-surface" aria-hidden />
              Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded-[4px] border border-dashed border-border-muted bg-surface-secondary"
                aria-hidden
              />
              Off
            </span>
          </div>

          {/* Days after the window: say why they are missing and offer the
              next window (team review: "what if I want to simulate later?"). */}
          {laterWindow && monthIdx >= monthsAvailable.length - 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-surface-secondary px-3 py-2">
              <p className="min-w-0 text-xs font-medium text-text-secondary">
                Classes after {laterWindow.after} count toward {laterWindow.label}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode(laterWindow.mode);
                  setMonthIdx(0);
                }}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-primary"
              >
                Simulate till {laterWindow.label}
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* ── COURSE SIMULATION BREAKDOWN ── */}
      <div className="space-y-4 pt-2">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative w-full flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search courses by code, title, or faculty..."
              className={cn(
                SEARCH_FIELD,
                "border border-border-muted bg-secondary/25 pl-9 pr-4 text-xs sm:text-sm focus:border-border-ink focus:bg-surface focus:shadow-none",
              )}
            />
          </div>

          {/* One dropdown, not five chips (owner: too many buttons). */}
          <SelectField<FilterType>
            triggerClassName={FILTER_TRIGGER}
            aria-label="Show courses"
            size="md"
            searchable={false}
            className="w-full sm:w-44 shrink-0"
            value={filterType}
            options={[
              { value: "all", label: "All courses" },
              { value: "safe", label: `Safe (≥${targetThreshold}%)` },
              { value: "risk", label: `At risk (<${targetThreshold}%)` },
              { value: "theory", label: "Theory only" },
              { value: "lab", label: "Labs only" },
            ]}
            onChange={setFilterType}
          />
        </div>

        {/* Course menu: one row per subject, each opening its own date skipper. */}
        {filteredCourses.length === 0 ? (
          <EmptyPanel
            icon={<BookOpen className="w-7 h-7" />}
            title="No courses match your filter"
            description="Try a different filter, or clear the search."
            variant="dashed"
          />
        ) : (
          // One card per course, outlined and tinted in the course colour
          // (teammate review: a list of identical cards looked cluttered).
          <div className="space-y-2.5">
            {/* Theory and lab of one course share a block (owner). */}
            {Object.values(
              filteredCourses.reduce<Record<string, typeof filteredCourses>>((acc, c) => {
                const base = String(c.courseCode).replace(/\((T|L|P|E|TH|LO)\)$/i, "");
                (acc[base] ||= []).push(c);
                return acc;
              }, {}),
            ).map((parts) => {
              const base = String(parts[0].courseCode).replace(/\((T|L|P|E|TH|LO)\)$/i, "");
              const renderPart = (course: (typeof filteredCourses)[number]) => {
                const isSafe = course.predictedPct >= targetThreshold;
                const isClose = isSafe && course.predictedPct < targetThreshold + 4;
                const expanded = openSubject?.courseCode === course.courseCode;
                const dates = expanded
                  ? courseMeetingDates(
                      course.courseCode,
                      dayCardsMap,
                      allWorkingDays,
                      effectiveDayMap,
                      course.ceiling,
                      course.lockDate,
                    )
                  : [];
                const skips = skipSetFor(courseSkips, course.courseCode);

                return (
                  <div key={course.courseCode} className={expanded ? "rounded-[10px] bg-surface-secondary" : ""}>
                    {/* One compact line per part, like the Marks list: part,
                  detail, projected %, thin bar (owner: make it smaller). */}
                    <button
                      type="button"
                      onClick={() => setOpenSubject(expanded ? null : course)}
                      aria-expanded={expanded}
                      aria-label={`${expanded ? "Hide" : "Choose dates to skip for"} ${course.courseCode}`}
                      className="w-full cursor-pointer rounded-[10px] px-2 py-2 text-left transition-colors hover:bg-surface-hover"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-14 shrink-0 font-label text-xs font-bold text-text-heading">
                          {course.isLab ? "Lab" : "Theory"}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs text-text-muted">
                          {[
                            course.slotName,
                            course.locked ? "locked" : "",
                            course.skippedCount > 0
                              ? `${course.skippedCount} skip${course.skippedCount === 1 ? "" : "s"}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span
                          data-private="attendance"
                          className={`shrink-0 font-display text-base font-bold leading-none ${
                            isSafe
                              ? isClose
                                ? "text-warning-foreground"
                                : "text-success-foreground"
                              : "text-danger-foreground"
                          }`}
                        >
                          {formatPercent(course.predictedPct, decimalValues)}%
                        </span>
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 text-text-muted transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
                          aria-hidden
                        />
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
                        <div
                          className={`h-full rounded-full ${isSafe ? (isClose ? "bg-ochre" : "bg-primary") : "bg-coral"}`}
                          style={{ width: `${Math.max(0, Math.min(100, course.predictedPct))}%` }}
                        />
                      </div>
                    </button>

                    {/* The dropdown: this subject's dates, revealed in place. */}
                    {expanded && (
                      <div className="px-4 pb-4 -mt-1">
                        {course.locked ? (
                          <p className="flex items-start gap-2 rounded-xl bg-surface-secondary p-3 text-xs leading-relaxed text-text-muted font-medium">
                            <Snowflake className="h-3.5 w-3.5 shrink-0 mt-px" />
                            <span>
                              Attendance is frozen
                              {course.lockDate ? <> as of {formatShortDate(course.lockDate)}</> : null}
                              {course.isLab ? " for lab" : " for theory"}, so there is nothing left to skip.
                            </span>
                          </p>
                        ) : dates.length === 0 ? (
                          <EmptyPanel
                            variant="dashed"
                            title="No classes left to project"
                            description="Every scheduled class for this course is in the past, or its attendance is already locked."
                          />
                        ) : (
                          <>
                            <p className="px-1 pb-2 text-xs leading-relaxed text-text-muted font-medium">
                              {course.isLab
                                ? "A lab session counts as two hours, so skipping one costs two classes."
                                : "Skipped dates count as absent for this subject only — nothing else on the timetable moves."}
                            </p>
                            <ListShell>
                              {dates.map((date) => {
                                const time = date.getTime();
                                const skipped = skips.has(time);
                                return (
                                  <button
                                    key={time}
                                    type="button"
                                    onClick={() => toggleSubjectSkip(course.courseCode, date)}
                                    aria-pressed={skipped}
                                    className="w-full py-2 px-3 flex items-center gap-3 text-left cursor-pointer transition-colors hover:bg-surface-hover active:bg-surface-tertiary "
                                  >
                                    <span
                                      className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl border ${
                                        skipped
                                          ? "border-border-ink bg-ochre text-white"
                                          : "border-border-muted bg-surface-secondary"
                                      }`}
                                    >
                                      <span className="text-xs font-bold uppercase leading-none opacity-80">
                                        {date.toLocaleDateString("en-GB", { weekday: "short" })}
                                      </span>
                                      <span className="text-sm font-bold font-outfit leading-tight">
                                        {date.getDate()}
                                      </span>
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-sm font-bold text-text-heading dark:text-text-heading">
                                        {date.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}
                                      </span>
                                      <span className="block text-xs font-medium text-text-muted dark:text-text-muted">
                                        {skipped
                                          ? `Will be marked absent${course.isLab ? " (2 hrs)" : ""}`
                                          : "Scheduled class"}
                                      </span>
                                    </span>
                                    <span
                                      className={`shrink-0 rounded-[6px] px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${
                                        skipped
                                          ? "bg-warning-surface text-warning-foreground"
                                          : "bg-surface-secondary text-text-muted "
                                      }`}
                                    >
                                      {skipped ? "Skipped" : "Skip"}
                                    </span>
                                  </button>
                                );
                              })}
                            </ListShell>
                            {course.skippedCount > 0 && (
                              <div className="pt-2">
                                <GhostButton
                                  onClick={() =>
                                    setCourseSkips((prev) => ({
                                      ...prev,
                                      [course.courseCode]: {},
                                    }))
                                  }
                                  title="Clear every skipped date for this subject"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Clear {course.skippedCount} skipped date
                                  {course.skippedCount === 1 ? "" : "s"}
                                </GhostButton>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              };
              const accent = courseAccent(base);
              return (
                <div
                  key={base}
                  className="relative overflow-hidden rounded-[14px] border py-2 pl-3 pr-2"
                  style={{
                    borderColor: `color-mix(in oklab, ${accent} 42%, transparent)`,
                    backgroundColor: `color-mix(in oklab, ${accent} 4%, var(--surface))`,
                  }}
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accent }} />
                  <div className="flex items-baseline justify-between gap-2 px-2">
                    <h3 className="min-w-0 truncate font-title text-[15px] font-extrabold text-text-heading">
                      {parts[0].courseTitle || base}
                    </h3>
                    <span className="shrink-0 font-mono text-xs text-text-muted">{base}</span>
                  </div>
                  {[...parts].sort((a, b) => Number(a.isLab) - Number(b.isLab)).map(renderPart)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* The rules, folded away and quiet (owner: the yellow box was loud). */}
      <details className="group rounded-[14px] border border-border-muted bg-surface px-4 py-1 text-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-label text-sm font-bold text-text-heading">
          How this works
          <ChevronRight className="h-4 w-4 text-text-muted transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <ul className="grid gap-2 pb-3 text-xs leading-relaxed text-text-secondary sm:grid-cols-2 sm:gap-x-6">
          <li>
            <strong className="text-text-primary">Freeze.</strong> Attendance stops counting three days before CAT I and
            CAT II.
          </li>
          <li>
            <strong className="text-text-primary">Labs count double.</strong> A lab is two hours, so missing one is two
            missed classes.
          </li>
          <li>
            <strong className="text-text-primary">Target.</strong> At or above {targetThreshold}% keeps you eligible for
            CAT and FAT.
          </li>
          <li>
            <strong className="text-text-primary">Only a simulation.</strong> Nothing here changes your VTOP records.
          </li>
        </ul>
      </details>
    </>
  );

  return (
    <PageShell
      syncedOps={["attendanceMarks"]}
      eyebrow="Attendance"
      title="Skip plan"
      subtitle={
        countMode ? (
          "Skip N classes"
        ) : (
          <>
            Projected <span data-private="attendance">{formatPercent(overallStats.predictedPct, decimalValues)}%</span>{" "}
            · target {targetThreshold}%
          </>
        )
      }
      onBack={onBack}
      actions={
        <>
          <GhostButton
            onClick={countMode ? () => setSkipCountInput("0") : handleResetAll}
            title="Reset simulation"
            className="min-h-11 min-w-11 justify-center !border-border-ink bg-surface shadow-brutal-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset</span>
          </GhostButton>
        </>
      }
    >
      {/* No By date / By count bar (team review): "I skip N classes" opens the
          count view, and this link comes back. */}
      {countMode ? (
        <button
          type="button"
          onClick={() => setPredictionView("date")}
          className="-mb-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-secondary hover:text-text-primary"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back to day by day
        </button>
      ) : null}
      {/* One compact panel, not a tile plus a 6-slide carousel (owner: too dense). */}
      {!countMode && (
        <div className="grid grid-cols-3 divide-x-2 divide-border-ink rounded-[14px] border-2 border-border-ink bg-surface shadow-brutal-sm">
          {[
            {
              label: "Projected",
              value: `${formatPercent(overallStats.predictedPct, decimalValues)}%`,
              sub: `now ${formatPercent(overallStats.currentPct, decimalValues)}%`,
              tone: overallStats.predictedPct >= targetThreshold ? "text-success-foreground" : "text-danger-foreground",
            },
            {
              label: "Can skip",
              value: String(overallStats.totalSafeBunks),
              sub: "classes",
              tone: "text-text-heading",
            },
            {
              // Home's number first, then where the plan leads: "0 at risk"
              // alone contradicted Home's "3 courses".
              label: "At risk now",
              value: String(atRiskNow),
              sub: `${overallStats.atRiskCount} by ${
                mode === "CAT1" ? "CAT I" : mode === "CAT2" ? "CAT II" : mode === "LID" ? "LID" : "term end"
              }`,
              tone: atRiskNow > 0 ? "text-danger-foreground" : "text-text-heading",
            },
          ].map((f) => (
            <div key={f.label} className="min-w-0 px-3 py-3">
              <p className="font-label text-xs font-semibold text-text-muted">{f.label}</p>
              <p data-private="attendance" className={`mt-1 font-display text-2xl font-bold leading-none ${f.tone}`}>
                {f.value}
              </p>
              <p className="mt-1 truncate text-xs text-text-muted">{f.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* The lock the reader is currently projecting against, spelled out. */}
      <p className="px-1 -mt-1 flex items-start gap-2 text-xs leading-relaxed text-text-muted font-medium">
        <Snowflake className="h-3.5 w-3.5 shrink-0 mt-px" />
        <span>
          {mode === "CAT1" || mode === "CAT2" ? (
            <>
              Attendance freezes <strong>{CAT_LOCK_OFFSET_DAYS} days before</strong>{" "}
              {mode === "CAT1" ? "CAT I" : "CAT II"}
              {activeMilestone.date ? <> — {formatShortDate(activeMilestone.date)}</> : null}. Classes from that day on
              are not counted.
            </>
          ) : mode === "LID" || mode === "ALL" ? (
            <>
              Labs lock{impDates.lidLabDate ? <> {formatShortDate(impDates.lidLabDate)}</> : " at LID"}, theory
              {impDates.lidTheoryDate ? <> {formatShortDate(impDates.lidTheoryDate)}</> : " at LID"}
              {lockedNow > 0 ? ` · ${lockedNow} course${lockedNow === 1 ? "" : "s"} frozen` : null}.
            </>
          ) : (
            <>Every scheduled working day is projected.</>
          )}
        </span>
      </p>

      {/* ── TARGET + COUNT UNTIL dropdowns; WHAT IF as two small actions (owner) ── */}
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 space-y-1">
          <span className="block px-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
            Target
          </span>
          <SelectField<TargetThresholdOption>
            triggerClassName={THIN_TRIGGER_SANS}
            className="sm:w-full"
            aria-label="Target attendance"
            size="md"
            searchable={false}
            value={String(targetThreshold) as TargetThresholdOption}
            options={THRESHOLD_OPTIONS.map((th) => ({ value: String(th) as TargetThresholdOption, label: `${th}%` }))}
            onChange={(next) => {
              const th = Number(next);
              setTargetThreshold(th);
              setSettings((prev) => ({ ...prev, targetAttendance: th }));
            }}
          />
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block px-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
            Count until
          </span>
          <SelectField<SimulationMode>
            triggerClassName={THIN_TRIGGER_SANS}
            className="sm:w-full"
            aria-label="Count until"
            size="md"
            searchable={false}
            value={mode}
            options={milestoneOptions
              .filter((o) => o.available)
              .map((o) => ({
                value: o.id as SimulationMode,
                label: o.date
                  ? `${o.label} (${o.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })})`
                  : o.label,
              }))}
            onChange={(next) => setMode(next)}
          />
        </label>
      </div>
      {countMode ? (
        countCourse ? (
          <section className="min-w-0 space-y-4 rounded-[14px] border-2 border-border-ink bg-surface p-3 sm:p-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-text-muted">Course</p>
              <SelectField
                triggerClassName={THIN_TRIGGER}
                aria-label="Course"
                value={countCourseIndex}
                options={predictions.map((course, index) => ({
                  value: String(index),
                  label: `${course.courseCode} · ${course.courseTitle} (${course.isLab ? "Lab" : "Theory"})`,
                }))}
                onChange={(value) => {
                  setCountCourseIndex(value);
                  setSkipCountInput("0");
                }}
              />
            </div>
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text-heading">
              Upcoming {countCourse.isLab ? "lab sessions" : "classes"} to skip
              <input
                type="text"
                inputMode="numeric"
                value={skipCountInput}
                aria-invalid={Boolean(countInputError)}
                aria-describedby={
                  countInputError ? "skip-count-error" : countCourse.isLab ? "skip-lab-weight" : undefined
                }
                onChange={(event) => setSkipCountInput(event.target.value)}
                className="h-11 w-20 rounded-[8px] border border-border-muted bg-surface px-2 text-center font-bold tabular-nums text-text-primary"
              />
            </label>
            {countInputError && (
              <p id="skip-count-error" role="alert" className="text-sm text-danger-foreground">
                {countInputError}
              </p>
            )}
            {countCourse.isLab && (
              <p id="skip-lab-weight" className="text-xs text-text-muted">
                One lab session counts as two attendance hours.
              </p>
            )}
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3" aria-live="polite">
              <div>
                <dt>Current attendance</dt>
                <dd className="font-bold" data-private="attendance">
                  {formatPercent(countCourse.currentPct, decimalValues)}%
                </dd>
              </div>
              <div>
                <dt>Predicted attendance</dt>
                <dd className="font-bold" data-private="attendance">
                  {countInputError ? "—" : `${formatPercent(countCourse.predictedPct, decimalValues)}%`}
                </dd>
              </div>
              <div>
                <dt>Remaining {countCourse.isLab ? "lab sessions" : "classes"}</dt>
                <dd className="font-bold">{countCourse.futureClasses}</dd>
              </div>
            </dl>
            {!countInputError && (
              <div aria-live="polite" data-private="attendance" className="space-y-1 text-sm">
                {countCourse.predictedPct >= targetThreshold ? (
                  <p className="font-bold text-success-foreground">Meets the {targetThreshold}% target.</p>
                ) : (
                  <p className="font-bold text-danger-foreground">Below the {targetThreshold}% target.</p>
                )}
                {countCourse.classesNeeded > 0 && (
                  <p className="text-text-muted">
                    Attend {countCourse.classesNeeded} {countCourse.isLab ? "lab" : "class"}{" "}
                    {countCourse.classesNeeded === 1 ? "session" : "sessions"} after the planned skips to reach{" "}
                    {targetThreshold}%.
                    {countCourse.classesNeeded > countCourse.futureClasses - skipCount &&
                      " There aren’t enough sessions left in this window."}
                  </p>
                )}
                {countCourse.locked && <p className="text-text-muted">Attendance is frozen for this window.</p>}
              </div>
            )}
          </section>
        ) : (
          <EmptyPanel title="No courses to project" />
        )
      ) : (
        dateSimulation
      )}
    </PageShell>
  );
}
