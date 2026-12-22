"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import { AnimatePresence, m } from "framer-motion";
import { cn } from "@amazecontinuityprojects/amazeui";
import BottomSheet from "../shared/BottomSheet";
import { ChipTabs, ToneDot } from "../shared/primitives";
import {
  dayMarkers,
  isExamDay,
  leadingBlanks,
  LEGEND_ITEMS,
  shortNoClassReason,
  todayKey,
  WEEKDAY_SHORT,
  type CalendarDayModel,
  type CalendarMonthModel,
} from "@/lib/calendarDay";

/**
 * The squircle the Theory and Lab log grids already use.
 *
 * Phones/tablets: number + dots, centred. Laptops (lg): a real calendar cell,
 * date top-left and the day's first event written out.
 */
const CELL =
  "relative h-12 sm:h-14 lg:h-24 rounded-[10px] border flex flex-col items-center justify-center gap-1 lg:items-start lg:justify-start lg:gap-1.5 lg:p-2 lg:text-left transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2";

/**
 * Day-type tint (our palette).
 *
 * Only two day types are tinted. `nonInstructional` is a *working* day at an
 * open college - there just is no teaching - so tinting it like a holiday
 * would paint a normal day red. `holiday` is the only genuinely-red day, and
 * `semiholiday` amber because a shortened list is still a list.
 */
const TINT: Record<CalendarDayModel["dayType"], string> = {
  instructional: "",
  semiholiday: "bg-amber-500/10",
  nonInstructional: "",
  holiday: "bg-red-500/10",
  other: "",
};

/** Quiet edges keep the dense seven-column grid from looking like buttons in a row. */
const EDGE: Record<CalendarDayModel["dayType"], string> = {
  instructional: "border-zinc-200 dark:border-zinc-800",
  semiholiday: "border-amber-500/40",
  nonInstructional: "border-zinc-200 dark:border-zinc-800",
  holiday: "border-red-500/40",
  // Outside the published calendar: dashed, so it reads as "no info", not as a day off.
  other: "border-dashed border-zinc-300 dark:border-zinc-700",
};

/** Date number colors paired with the calendar's day fills. */
const INK: Record<CalendarDayModel["dayType"], string> = {
  instructional: "text-zinc-900 dark:text-white",
  semiholiday: "text-amber-600 dark:text-amber-400",
  nonInstructional: "text-sky-600 dark:text-sky-400",
  holiday: "text-red-600 dark:text-red-400",
  other: "text-zinc-400 dark:text-zinc-500",
};

/** An exam is more urgent than the day type. */
const EXAM_TINT = "bg-amber-500/10";
const EXAM_EDGE = "border-amber-500/50";
const EXAM_INK = "text-amber-600 dark:text-amber-400";

const DAY_TYPE_TEXT: Record<CalendarDayModel["dayType"], string> = {
  instructional: "Instructional day",
  semiholiday: "Shortened day",
  nonInstructional: "No classes, college open",
  holiday: "Holiday",
  other: "Not in the academic calendar",
};

const RING = "ring-2 ring-inset ring-indigo-500 dark:ring-indigo-400";

/**
 * The month grid.
 *
 * Built on the same squircle the Theory and Lab log pages already draw
 * (`AttendanceCalendarView`, compact mode), with the redesign's cell layout:
 * compact on a phone, a real calendar cell on a laptop. The day sheet is the
 * drill-down; the cell only has to say "there is something here".
 */
export default function MonthGrid({
  months,
  activeIndex,
  onMonthChange,
  onSelectDay,
  selectedDateKey = null,
  hideAttendance = false,
  showMonthTabs = true,
  className = "",
}: {
  months: CalendarMonthModel[];
  activeIndex: number;
  onMonthChange: (index: number) => void;
  onSelectDay: (day: CalendarDayModel, month: CalendarMonthModel) => void;
  /** Ring on the day the sheet is open for. */
  selectedDateKey?: string | null;
  /** Privacy mode: drop attendance dots, keep event dots. */
  hideAttendance?: boolean;
  /** The scrolling month chips; off when the caller has its own month header. */
  showMonthTabs?: boolean;
  className?: string;
}) {
  const today = todayKey();
  const [showKey, setShowKey] = useState(false);
  const month = months[activeIndex];
  const blanks = useMemo(() => (month ? leadingBlanks(month.year, month.monthIndex) : 0), [month]);

  if (!month) {
    return <div className={cn("p-8 text-center text-xs font-bold text-zinc-400", className)}>No calendar loaded.</div>;
  }

  const monthOptions = months.map((m) => ({ value: m.id, label: m.shortLabel, title: m.label }));

  return (
    <div className={cn("w-full min-w-0 flex flex-col gap-3", className)}>
      {showMonthTabs ? (
        <ChipTabs
          options={monthOptions}
          value={month.id}
          onChange={(id) => onMonthChange(months.findIndex((m) => m.id === id))}
        />
      ) : null}

      <AnimatePresence mode="wait">
        <m.div
          key={month.id}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.2 }}
          className="w-full grid grid-cols-7 gap-1 text-center"
        >
          {WEEKDAY_SHORT.map((day) => (
            <div key={day} className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 py-1">
              {day.slice(0, 2)}
            </div>
          ))}

          {Array.from({ length: blanks }, (_, i) => (
            // Same height as a day cell: a square made the first row tall and
            // empty on a laptop.
            <div key={`blank-${i}`} className="h-12 sm:h-14 lg:h-24" aria-hidden="true" />
          ))}

          {month.days.map((day) => {
            const isToday = day.dateKey === today;
            const isSelected = day.dateKey === selectedDateKey;
            const markers = dayMarkers(day, hideAttendance);
            const examDay = isExamDay(day);
            // A weekend VTOP leaves out is just a day off, not an unknown.
            const wd = day.fullDate.getDay();
            const look = day.dayType === "other" && (wd === 0 || wd === 6) ? "nonInstructional" : day.dayType;
            const tint = examDay ? EXAM_TINT : TINT[look];
            const edge = examDay ? EXAM_EDGE : EDGE[look];
            const ink = examDay ? EXAM_INK : INK[look];
            const notable = day.events.filter((e) => e.kind !== "class" && e.kind !== "working");
            const eventCount = notable.length;
            const accessibleDayType = examDay
              ? "Exam scheduled"
              : day.noClassReason
                ? `${DAY_TYPE_TEXT[day.dayType]}: ${day.noClassReason}`
                : DAY_TYPE_TEXT[day.dayType];

            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => onSelectDay(day, month)}
                title={`${formatDayLabel(day)} · ${accessibleDayType}`}
                aria-label={`${formatDayLabel(day)}, ${accessibleDayType}${
                  eventCount ? `, ${eventCount} events` : ""
                }${day.taskCount ? `, ${day.taskCount} tasks due` : ""}`}
                // A day cell navigates, it does not toggle: `aria-current="date"`
                // is the honest annotation, and the selected ring is visual only.
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  CELL,
                  tint,
                  edge,
                  isSelected && RING,
                  isToday && !isSelected && "ring-2 ring-inset ring-zinc-400 dark:ring-zinc-600",
                  "hover:brightness-[0.97] dark:hover:brightness-110",
                )}
              >
                <span className={cn("text-xs lg:text-sm font-bold font-outfit leading-none", ink)}>{day.date}</span>

                {/* Laptops: say why a college-open day has no classes. */}
                {notable.length === 0 && day.noClassReason ? (
                  <span className={cn("hidden lg:block w-full truncate text-xs font-medium leading-tight", ink)}>
                    {shortNoClassReason(day.noClassReason)}
                  </span>
                ) : null}

                {/* Laptops: the first event in words, "+N" for the rest. */}
                {notable.length > 0 ? (
                  <span className={cn("hidden lg:block w-full truncate text-xs font-semibold leading-tight", ink)}>
                    {notable[0].title}
                    {notable.length > 1 ? <span className="font-normal"> +{notable.length - 1}</span> : null}
                  </span>
                ) : null}

                {/* Dots are the cell's second line. With one dot it sits in the
                    same optical position as the theory/lab grids; with three it
                    wraps to a cluster, which is the signal that the day is
                    worth opening. */}
                <span className={cn("flex items-center gap-0.5 h-1.5", notable.length > 0 && "lg:mt-auto")}>
                  {markers.length > 0 ? (
                    markers.map((tone, i) => <ToneDot key={`${tone}-${i}`} tone={tone} />)
                  ) : (
                    // No events: one hollow slot, so every cell is the same
                    // height and the grid does not breathe when you switch
                    // months.
                    <span className="w-1.5 h-1.5" />
                  )}
                </span>
              </button>
            );
          })}
        </m.div>
      </AnimatePresence>

      {/* The key lives in a sheet: five swatches and four dots under every
          month pushed the page down. */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {LEGEND_ITEMS.slice(0, 3).map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <ToneDot tone={item.tone} size="md" />
              {item.label}
            </span>
          ))}
        </span>
        <button
          type="button"
          onClick={() => setShowKey(true)}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <Info className="h-4 w-4" aria-hidden />
          Key
        </button>
      </div>

      {showKey ? (
        <BottomSheet
          onClose={() => setShowKey(false)}
          overlayId="calendar-key"
          maxWidth="max-w-md"
          title="Calendar key"
          closeLabel="Close calendar key"
        >
          <div className="space-y-4 pb-2">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Day colour</p>
              <ul className="grid gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                {KEY_DAYS.map(([type, label, hint]) => (
                  <li key={label} className="flex items-center gap-2.5">
                    <DaySwatch type={type} />
                    <span>
                      {label}
                      <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">{hint}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Dots</p>
              <ul className="grid gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                {LEGEND_ITEMS.map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5">
                    <span className="flex w-6 justify-center">
                      <ToneDot tone={item.tone} size="md" />
                    </span>
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </BottomSheet>
      ) : null}
    </div>
  );
}

function formatDayLabel(day: CalendarDayModel): string {
  return day.fullDate.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

type KeyType = CalendarDayModel["dayType"] | "exam";

const KEY_DAYS: readonly (readonly [KeyType, string, string])[] = [
  ["instructional", "Classes", "Classes run (short days too)"],
  ["exam", "Exam", "A paper is scheduled"],
  ["holiday", "Holiday", "College is shut"],
  ["nonInstructional", "No classes", "Weekend, or college open without classes"],
  ["other", "Not in calendar", "VTOP has not published this day"],
];

/** A tiny day cell (the real cell's tint, edge and ink), not a checkbox-like square. */
function DaySwatch({ type }: { type: KeyType }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-[5px] border font-outfit text-xs font-bold leading-none",
        type === "exam" ? EXAM_TINT : TINT[type],
        type === "exam" ? EXAM_EDGE : EDGE[type],
        type === "exam" ? EXAM_INK : INK[type],
      )}
      aria-hidden
    >
      12
    </span>
  );
}

/** Placeholder grid while the academic calendar loads (kept to our cell shape). */
export function MonthGridSkeleton() {
  return (
    <div className="w-full flex flex-col gap-3" role="status" aria-label="Loading academic calendar" aria-busy="true">
      <div className="grid grid-cols-7 gap-1" aria-hidden>
        {WEEKDAY_SHORT.map((day) => (
          <div key={day} className="flex h-6 items-center justify-center">
            <div className="h-3 w-6 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
        ))}
        {Array.from({ length: 35 }, (_, index) => (
          <div key={index} className="h-12 sm:h-14 lg:h-24">
            <div className="h-full w-full rounded-[10px] bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading academic calendar…</span>
    </div>
  );
}
