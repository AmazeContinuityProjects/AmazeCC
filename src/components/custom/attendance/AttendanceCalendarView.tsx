import { parseDayDate } from "@/lib/calendarDay";
import { useState, useMemo } from "react";
import { getDay } from "date-fns";
import { AnimatePresence, m } from "framer-motion";
import { CheckCircle2, FileText } from "lucide-react";
import BottomSheet from "../shared/BottomSheet";
import { clickable } from "@/lib/a11y";
import { DAY_LABELS, DAY_ORDER } from "@/lib/generated/timetable";
import type { CourseAttendanceHistoryEntry } from "@/types/course";

/**
 * One memoised lookup for a calendar cell's status fill. `statusTint` is called
 * for every cell of every month and every re-render, so the branch chain is
 * resolved once per (variant, tracker mode, status) and cached. The helpers
 * themselves live at module scope rather than being rebuilt inside the render.
 *
 * The dots carry only hue now — the old `shadow-[0_0_…]` neon glow was a second,
 * decorative signal on top of the tint, and shape + the screen-reader status
 * already say the same thing without it.
 */
type StatusFill = { bg: string; dot: string };
const FILL_CACHE = new Map<string, StatusFill>();

function statusFill(status: string | undefined, isODTracker: boolean, wide: boolean): StatusFill {
  const key = `${wide ? "wide" : "compact"}|${isODTracker ? "od" : "std"}|${status ?? ""}`;
  const cached = FILL_CACHE.get(key);
  if (cached) return cached;

  const fill: StatusFill = { bg: "", dot: "" };
  const set = (bg: string, dot: string) => {
    fill.bg = bg;
    fill.dot = dot;
  };

  if (wide) {
    if (isODTracker) {
      if (status === "valid od") set("bg-emerald-50/50  dark:bg-emerald-500/10", "bg-emerald-500");
      else if (status === "wasted od") set("bg-red-50/50  dark:bg-red-500/10", "bg-red-500");
      else if (status === "partial wasted od") set("bg-amber-50/50  dark:bg-amber-500/10", "bg-amber-500");
    } else {
      if (status === "present") set("bg-emerald-50/50  dark:bg-emerald-500/10", "bg-emerald-500");
      else if (status === "absent") set("bg-red-50/50  dark:bg-red-500/10", "bg-red-500");
      else if (status === "on duty" || status === "partial od")
        set("bg-yellow-50/50  dark:bg-amber-500/10", "bg-yellow-500");
      else if (status && status.includes("half-day")) set("bg-orange-50/50  dark:bg-orange-500/10", "bg-orange-500");
      else if (status === "partially absent") set("bg-rose-50/50  dark:bg-rose-500/10", "bg-rose-500");
    }
  } else if (isODTracker) {
    if (status === "valid od") set("bg-emerald-500/15 dark:bg-emerald-500/15", "bg-emerald-500");
    else if (status === "wasted od") set("bg-red-500/15 dark:bg-red-500/15", "bg-red-500");
    else if (status === "partial wasted od") set("bg-amber-500/15 dark:bg-amber-500/15", "bg-amber-500");
  } else {
    if (status === "present") set("bg-emerald-500/15 dark:bg-emerald-500/15", "bg-emerald-500");
    else if (status === "absent") set("bg-red-500/15 dark:bg-red-500/15", "bg-red-500");
    else if (status === "on duty" || status === "partial od")
      set("bg-amber-500/15 dark:bg-amber-500/15", "bg-amber-500");
    else if (status && status.includes("half-day")) set("bg-orange-500/15 dark:bg-orange-500/15", "bg-orange-500");
    else if (status === "partially absent") set("bg-rose-500/15 dark:bg-rose-500/15", "bg-rose-500");
  }

  FILL_CACHE.set(key, fill);
  return fill;
}

/** Compact-mode tint; named alias so the call site reads clearly. */
const statusTint = (status: string | undefined, isODTracker: boolean): StatusFill =>
  statusFill(status, isODTracker, false);

/** Present: dot. Absent: diamond. On duty: square. Partial or half-day: short bar. */
function dotShape(status: string | undefined): string {
  if (!status) return "w-1.5 h-1.5 rounded-full";
  if (status === "absent" || status === "wasted od") return "w-1.5 h-1.5 rotate-45 rounded-[1px]";
  if (status === "on duty" || status === "partial od" || status === "valid od") return "w-1.5 h-1.5 rounded-[1px]";
  if (status.includes("partial") || status.includes("half-day")) return "w-2.5 h-1 rounded-full";
  return "w-1.5 h-1.5 rounded-full";
}

export interface AttendanceCalendarViewProps {
  analyzeCalendars?: any[];
  historyList: (CourseAttendanceHistoryEntry | any)[];
  notesTracker?: Record<string, Record<string, boolean>>;
  toggleNotes?: (...args: any[]) => void;
  courseCode?: string;
  isOverall?: boolean;
  toggleIndividualNote?: (...args: any[]) => void;
  isODTracker?: boolean;
  compact?: boolean;
}

const MONTHS = [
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

/** The calendar's months plus any month with a marked class, oldest first. */
function withMarkedMonths(calendars: any[], history: any[]): any[] {
  const position = (cal: any) => {
    const month = MONTHS.findIndex((m) =>
      String(cal?.month ?? "")
        .toLowerCase()
        .includes(m),
    );
    return Number(cal?.year || new Date().getFullYear()) * 12 + month;
  };
  const have = new Set(calendars.map(position));
  const added: any[] = [];
  for (const entry of history ?? []) {
    const d = parseDayDate(entry?.date);
    const key = d.getFullYear() * 12 + d.getMonth();
    if (Number.isNaN(key) || have.has(key)) continue;
    have.add(key);
    const length = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    added.push({
      month: `${MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`,
      year: d.getFullYear(),
      days: Array.from({ length }, (_, i) => ({ date: i + 1 })),
    });
  }
  return added.length === 0 ? calendars : [...calendars, ...added].sort((a, b) => position(a) - position(b));
}

export default function AttendanceCalendarView({
  analyzeCalendars,
  historyList,
  notesTracker,
  toggleNotes,
  courseCode,
  isOverall,
  toggleIndividualNote,
  isODTracker = false,
  compact = false,
}: AttendanceCalendarViewProps) {
  const [pickedIdx, setActiveIdx] = useState<number | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [selectedOverallDate, setSelectedOverallDate] = useState(null);

  // The published calendar covers one semester, and not always all of it. Add
  // every other month that has a class marked, or those classes never show.
  const safeCalendars = useMemo(
    () => withMarkedMonths(Array.isArray(analyzeCalendars) ? analyzeCalendars : [], historyList ?? []),
    [analyzeCalendars, historyList],
  );

  // Opens on this month. When it has no classes marked yet, the latest month
  // that does (people read an empty grid as broken).
  const openIdx = useMemo(() => {
    const indexOf = (d: Date) => {
      const name = d.toLocaleString("en-US", { month: "long" }).toLowerCase();
      return safeCalendars.findIndex(
        (c) =>
          String(c?.month ?? "")
            .toLowerCase()
            .includes(name) &&
          (!c.year || Number(c.year) === d.getFullYear()),
      );
    };
    const now = indexOf(new Date());
    const marked = (historyList ?? []).map((h) => parseDayDate(h.date)).filter((d) => !Number.isNaN(d.getTime()));
    const withClasses = marked.map(indexOf).filter((n) => n !== -1);
    if (withClasses.length === 0 || withClasses.includes(now)) return Math.max(now, 0);
    return Math.max(...withClasses);
  }, [safeCalendars, historyList]);
  const activeIdx = pickedIdx ?? openIdx;
  const activeMonth = safeCalendars[activeIdx];
  // Mon-first weekday headers from the canonical day order/labels.
  const weekdays = DAY_ORDER.map((d) => DAY_LABELS[d].slice(0, 3));

  const monthData = useMemo(() => {
    if (!activeMonth) return null;

    const monthStr = activeMonth.month?.toLowerCase() || "";
    const mIndex = MONTHS.findIndex((m) => monthStr.includes(m));
    const year = activeMonth.year || new Date().getFullYear();

    if (mIndex === -1) return null;

    const firstDayOfMonth = new Date(year, mIndex, 1);
    let firstDay = getDay(firstDayOfMonth); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    // Adjust for Mon-Sun week
    firstDay = firstDay === 0 ? 6 : firstDay - 1;

    const blanksCount = firstDay;
    const blanks = Array.from({ length: blanksCount }, (_, i) => i);

    // We use activeMonth.days to render exactly the days available, or generate standard days
    // Assuming activeMonth.days is an array of { date: number, type: string, events: [] }
    const daysInMonth = activeMonth.days || [];

    // Let's create a map for history dates
    const historyMap = {};
    (historyList ?? []).forEach((d) => {
      const dateObj = parseDayDate(d.date);
      if (dateObj.getFullYear() === year && dateObj.getMonth() === mIndex) {
        historyMap[dateObj.getDate()] = {
          status: String((isOverall ? d.overallStatus : d.status) ?? "").toLowerCase(),
          entry: d,
        };
      }
    });

    return { blanks, daysInMonth, historyMap, mIndex, year };
  }, [activeMonth, historyList, isOverall]);

  if (safeCalendars.length === 0 || !monthData) {
    return <div className="p-8 text-center text-text-muted">No calendar data available for this semester.</div>;
  }

  // Compact mode: edge-to-edge squircle date grid. Dates carry their own
  // coloured tint + shape-only dot — no status words, no per-day actions.
  if (compact) {
    const inMonth = (historyList ?? []).filter((h) => {
      const d = parseDayDate(h.date);
      return d.getFullYear() === monthData.year && d.getMonth() === monthData.mIndex;
    });
    const statusOf = (h: any) => String((isOverall ? h.overallStatus : h.status) ?? "").toLowerCase();
    // A day can hold two classes of one subject; name both.
    const openClasses = openDay === null ? [] : inMonth.filter((h) => parseDayDate(h.date).getDate() === openDay);
    const openLabel =
      openDay === null
        ? ""
        : new Date(monthData.year, monthData.mIndex, openDay).toLocaleDateString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
          });
    return (
      <div className="w-full min-w-0 flex flex-col">
        {/* Month Selector */}
        <div className="w-full flex gap-1.5 pb-3 overflow-x-auto hide-scrollbar">
          {safeCalendars.map((cal, idx) => (
            <button
              key={idx}
              // Bring the open month into view without moving the page.
              ref={(el) => {
                if (el && idx === activeIdx && el.parentElement)
                  el.parentElement.scrollLeft = el.offsetLeft - el.parentElement.offsetLeft;
              }}
              onClick={() => {
                setActiveIdx(idx);
                setOpenDay(null);
              }}
              className={`px-3 py-1.5 min-h-11 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer shrink-0 active:scale-95 ${
                idx === activeIdx ? "bg-indigo-600 text-white shadow-xs" : "bg-surface-secondary text-text-muted"
              }`}
            >
              {cal.month}
            </button>
          ))}
        </div>

        {/* Compact date grid: all seven days fit a phone. */}
        <div className="w-full overflow-x-auto hide-scrollbar">
          <AnimatePresence mode="wait">
            <m.div
              key={activeIdx}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="grid w-full grid-cols-7 gap-1 text-center"
            >
              {weekdays.map((day) => (
                <div key={day} className="text-xs font-black uppercase tracking-wider text-text-muted py-1">
                  {day.slice(0, 2)}
                </div>
              ))}

              {monthData.blanks.map((_, i) => (
                <div key={`blank-${i}`} className="aspect-square" />
              ))}

              {monthData.daysInMonth.map((dayInfo, i) => {
                const date = Number(dayInfo.date);
                const dataObj = monthData.historyMap[date];
                const tint = statusTint(dataObj?.status, isODTracker);
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setOpenDay(date === openDay ? null : date)}
                    aria-pressed={date === openDay}
                    className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${tint.bg} ${date === openDay ? "border-border-ink" : "border-transparent"}`}
                  >
                    <span
                      className={`text-xs font-black font-outfit leading-none ${dataObj ? "text-text-heading" : "text-text-muted"}`}
                    >
                      {date}
                    </span>
                    {tint.dot ? (
                      // Shape as well as colour, so present/absent is
                      // readable without telling red from green.
                      <span aria-hidden="true" className={`${dotShape(dataObj?.status)} ${tint.dot}`} />
                    ) : (
                      <span className="w-1.5 h-1.5" />
                    )}
                    {dataObj?.status ? <span className="sr-only">{dataObj.status}</span> : null}
                  </button>
                );
              })}
            </m.div>
          </AnimatePresence>
        </div>

        {/* The key doubles as the month's count, and a tapped day answers here. */}
        <div className="mt-3 space-y-2 border-t border-border-muted pt-3 text-sm">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-text-muted">
            {(isODTracker
              ? [
                  ["valid od", "Valid"],
                  ["wasted od", "Wasted"],
                ]
              : [
                  ["present", "Present"],
                  ["absent", "Absent"],
                  ["on duty", "On duty"],
                ]
            ).map(([status, label]) => (
              <li key={status} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`${dotShape(status)} ${statusTint(status, isODTracker).dot}`} />
                {label} {inMonth.filter((h) => statusOf(h) === status).length}
              </li>
            ))}
          </ul>
          <p className="text-text-secondary" aria-live="polite">
            {openDay === null
              ? "Tap a day to see that class."
              : openClasses.length > 0
                ? `${openLabel}: ${openClasses.map((h) => (isOverall ? h.overallStatus : h.status)).join(", ")}`
                : `${openLabel}: no class marked`}
          </p>
        </div>

        {/* Individual Notes Sheet for Overall Mode */}
        <AnimatePresence>
          {selectedOverallDate && (
            <BottomSheet
              onClose={() => setSelectedOverallDate(null)}
              overlayId="attendance-date-notes-compact"
              maxWidth="max-w-sm"
              title={selectedOverallDate.date}
              closeLabel="Close date notes"
            >
              <div className="space-y-3 pt-1">
                {selectedOverallDate.missedClasses.map((c, idx) => {
                  const isSecured = notesTracker[c.courseCode]?.[selectedOverallDate.date] === true;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 bg-surface-secondary/60 p-3 rounded-xl border border-border-muted"
                    >
                      <div>
                        <p className="text-sm font-bold text-text-primary">{c.courseTitle}</p>
                        <p className="text-xs text-text-muted uppercase tracking-wider">
                          {c.courseCode} • {c.status}
                        </p>
                      </div>
                      <button
                        onClick={(e) => toggleIndividualNote(selectedOverallDate.date, c.courseCode, e)}
                        className={`flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-11 rounded-lg border text-xs font-semibold transition-all shrink-0 active:scale-95 ${
                          isSecured
                            ? "bg-emerald-100 text-emerald-700   dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-surface border border-border-muted text-text-muted hover:bg-surface-secondary"
                        }`}
                      >
                        {isSecured ? <CheckCircle2 size={14} /> : <FileText size={14} />}
                        {isSecured ? "Secured" : "Get Notes"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </BottomSheet>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 md:p-6 p-3 flex flex-col items-center">
      {/* Month Selector */}
      <div className="w-full max-w-5xl flex flex-wrap justify-center gap-2 pb-4 px-1">
        {safeCalendars.map((cal, idx) => (
          <button
            key={idx}
            onClick={() => setActiveIdx(idx)}
            className={`px-4 py-1.5 min-h-11 rounded-lg text-sm font-semibold transition-all whitespace-nowrap active:scale-95 ${
              idx === activeIdx
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-surface-secondary text-text-muted hover:bg-surface-secondary/80"
            }`}
          >
            {cal.month}
          </button>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="w-full overflow-hidden rounded-xl border border-border-muted bg-surface shadow-sm">
        <AnimatePresence mode="wait">
          <m.div
            key={activeIdx}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="w-full overflow-x-auto hide-scrollbar"
          >
            <div className="w-full min-w-[420px] grid grid-cols-7 text-center border-collapse">
              {weekdays.map((day) => (
                <div
                  key={day}
                  className="font-bold py-2 border-b border-border-muted text-xs tracking-wider uppercase text-text-muted bg-surface-secondary/50"
                >
                  {day}
                </div>
              ))}

              {monthData.blanks.map((_, i) => (
                <div key={`blank-${i}`} className="h-14 sm:h-18 border-b border-r border-border-muted/40" />
              ))}

              {monthData.daysInMonth.map((dayInfo, i) => {
                const date = Number(dayInfo.date);
                const dataObj = monthData.historyMap[date];
                const status = dataObj?.status;
                const entry = dataObj?.entry;

                // One fill channel per cell: the tinted background. The dot
                // carries status by hue, and the status itself stays available
                // to screen readers, so the old coloured status word was a
                // second, redundant channel. The lookup is memoised at module
                // scope (see `statusFill`).
                const tint = statusFill(status, isODTracker, true);
                const bgClass = tint.bg || "bg-transparent hover:bg-surface-secondary/40";
                const dotColor = tint.dot;

                const isLastCol = (monthData.blanks.length + i + 1) % 7 === 0;

                const exactDateStr = entry ? entry.date : null;

                let hasNotes = false;
                const isMissed = isOverall
                  ? entry?.missedClasses?.length > 0
                  : status === "absent" || status === "on duty";

                if (isOverall && isMissed && exactDateStr) {
                  hasNotes = entry.missedClasses.every((c) => notesTracker[c.courseCode]?.[exactDateStr] === true);
                } else if (!isOverall && exactDateStr) {
                  hasNotes = notesTracker[courseCode]?.[exactDateStr] === true;
                }

                return (
                  <div
                    key={date}
                    {...clickable(() => {
                      if (isOverall && isMissed) setSelectedOverallDate(entry);
                    })}
                    className={`relative flex flex-col p-1.5 h-16 sm:h-20 border-b border-border-muted/60 transition-all ${bgClass} ${isLastCol ? "" : "border-r"} ${isOverall && isMissed ? "cursor-pointer hover:shadow-inner" : ""}`}
                  >
                    <div className="w-full flex justify-between items-start">
                      <span className={`text-xs font-semibold ${status ? "text-text-primary" : "text-text-muted"}`}>
                        {date}
                      </span>
                      {dotColor && <div className={`w-2 h-2 rounded-full mt-1 ${dotColor}`} />}
                    </div>
                    {status && (
                      <div className="mt-auto text-left flex flex-col gap-1.5">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider ${
                            isODTracker
                              ? status === "valid od"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : status === "wasted od"
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-amber-600 dark:text-amber-400"
                              : status === "present"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : status === "absent"
                                  ? "text-red-600 dark:text-red-400"
                                  : status.includes("half-day")
                                    ? "text-amber-600 dark:text-amber-400"
                                    : status.includes("partially absent")
                                      ? "text-red-600 dark:text-red-400"
                                      : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {status}
                        </span>

                        {isMissed && exactDateStr && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isOverall) toggleNotes(exactDateStr, entry.missedClasses, e);
                              else toggleNotes(exactDateStr);
                            }}
                            className={`relative hit-expand flex items-center justify-center gap-1 p-1 sm:px-2 sm:py-1 rounded-md border text-xs font-semibold transition-all shrink-0 mt-auto ${
                              hasNotes
                                ? "bg-emerald-50 border border-emerald-200 text-emerald-700    dark:bg-emerald-900/20 dark:border-emerald-800/50 dark:text-emerald-400"
                                : "bg-surface border border-border-muted text-text-muted hover:bg-surface-secondary"
                            }`}
                          >
                            {hasNotes ? <CheckCircle2 size={12} /> : <FileText size={12} />}
                            <span className="truncate">{hasNotes ? "Secured" : "Notes"}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </m.div>
        </AnimatePresence>
      </div>

      {/* Individual Notes Sheet for Overall Mode */}
      <AnimatePresence>
        {selectedOverallDate && (
          <BottomSheet
            onClose={() => setSelectedOverallDate(null)}
            overlayId="attendance-date-notes-wide"
            maxWidth="max-w-sm"
            title={selectedOverallDate.date}
            closeLabel="Close date notes"
          >
            <div className="space-y-3 pt-1">
              {selectedOverallDate.missedClasses.map((c, idx) => {
                const isSecured = notesTracker[c.courseCode]?.[selectedOverallDate.date] === true;
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 bg-surface-secondary/60 p-3 rounded-xl border border-border-muted"
                  >
                    <div>
                      <p className="text-sm font-bold text-text-primary">{c.courseTitle}</p>
                      <p className="text-xs text-text-muted uppercase tracking-wider">
                        {c.courseCode} • {c.status}
                      </p>
                    </div>
                    <button
                      onClick={(e) => toggleIndividualNote(selectedOverallDate.date, c.courseCode, e)}
                      className={`flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-11 rounded-lg border text-xs font-semibold transition-all shrink-0 active:scale-95 ${
                        isSecured
                          ? "bg-emerald-100 text-emerald-700   dark:bg-emerald-900/30 dark:text-emerald-400"
                          : "bg-surface border border-border-muted text-text-muted hover:bg-surface-secondary"
                      }`}
                    >
                      {isSecured ? <CheckCircle2 size={14} /> : <FileText size={14} />}
                      {isSecured ? "Secured" : "Get Notes"}
                    </button>
                  </div>
                );
              })}
            </div>
          </BottomSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
