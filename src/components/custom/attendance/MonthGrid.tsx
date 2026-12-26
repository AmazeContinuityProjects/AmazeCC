"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import BottomSheet from "../shared/BottomSheet";
import { AnimatePresence, m } from "framer-motion";
import { cn, Skeleton } from "@amazecontinuityprojects/amazeui";
import { ChipTabs, ToneDot } from "../shared/primitives";
import {
  dayMarkers,
  CALENDAR_DAY_EDGE,
  CALENDAR_DAY_INK,
  CALENDAR_DAY_TINT,
  CALENDAR_EXAM_EDGE,
  CALENDAR_EXAM_INK,
  CALENDAR_EXAM_TINT,
  isExamDay,
  leadingBlanks,
  LEGEND_ITEMS,
  shortNoClassReason,
  todayKey,
  WEEKDAY_SHORT,
  type CalendarDayModel,
  type CalendarMonthModel,
} from "@/lib/calendarDay";

/** The squircle the Theory and Lab log grids already use. */
/* Capped height, not aspect-square: on a wide desktop card square cells grew
   to ~120px and the month became mostly empty space. */
// Phones/tablets: number + dots, centred. Laptops (lg): a real calendar cell,
// date top-left and the day's first event written out (owner: the laptop
// calendar was big empty boxes).
const CELL =
  "calendar-day-cell relative h-12 sm:h-14 lg:h-24 rounded-[10px] border flex flex-col items-center justify-center gap-1 lg:items-start lg:justify-start lg:gap-1.5 lg:p-2 lg:text-left transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight focus-visible:ring-offset-2";

const DAY_TYPE_TEXT: Record<CalendarDayModel["dayType"], string> = {
  instructional: "Instructional day",
  semiholiday: "Shortened day",
  nonInstructional: "No classes, college open",
  holiday: "Holiday",
  other: "Not in the academic calendar",
};

/** Selected day: ink tile (same as Home); today: a distinct ochre ring. */
const RING = "!bg-text-primary !text-background !border-border-ink [&_span]:!text-background shadow-brutal-sm";

/**
 * The month grid.
 *
 * Built on the same squircle the Theory and Lab log pages already draw
 * (`AttendanceCalendarView`, compact mode): `aspect-square` cells, a neon dot
 * under the number, mild tint instead of a heavy fill. Those pages show
 * attendance status, which is one bit; this grid has to show up to five
 * concurrent things, so it spends the cell's second line on tone dots instead
 * of a status word.
 *
 * The old page's grid was the opposite trade: a `min-h-20` cell with a pill, a
 * hidden "+N more" line, and a 256px hover tooltip on every cell. A tooltip
 * that has to be hovered to be read is a tooltip that a phone never shows, so
 * the day sheet is the drill-down now and the cell only has to say "there is
 * something here".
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
  hideAttendance?: boolean;
  /** The scrolling month chips; off when the caller has its own ‹ month › header. */
  showMonthTabs?: boolean;
  className?: string;
}) {
  const today = todayKey();
  const [showKey, setShowKey] = useState(false);
  const month = months[activeIndex];
  const blanks = useMemo(() => (month ? leadingBlanks(month.year, month.monthIndex) : 0), [month]);

  if (!month) {
    return (
      <div className={cn("p-8 text-center text-xs font-bold text-text-muted", className)}>No calendar loaded.</div>
    );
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
            <div key={day} className="text-xs font-bold uppercase tracking-wider text-text-muted py-1">
              {day.slice(0, 2)}
            </div>
          ))}

          {Array.from({ length: blanks }, (_, i) => (
            // Same height as a day cell: aspect-square made the first row ~120px
            // tall and empty on a laptop.
            <div key={`blank-${i}`} className="h-12 sm:h-14 lg:h-24" aria-hidden="true" />
          ))}

          {month.days.map((day) => {
            const isToday = day.dateKey === today;
            const isSelected = day.dateKey === selectedDateKey;
            const markers = dayMarkers(day, hideAttendance);
            const examDay = isExamDay(day);
            // A weekend VTOP leaves out is just a day off, not an unknown (owner).
            const wd = day.fullDate.getDay();
            const look = day.dayType === "other" && (wd === 0 || wd === 6) ? "nonInstructional" : day.dayType;
            const tint = examDay ? CALENDAR_EXAM_TINT : CALENDAR_DAY_TINT[look];
            const edge = examDay ? CALENDAR_EXAM_EDGE : CALENDAR_DAY_EDGE[look];
            const ink = examDay ? CALENDAR_EXAM_INK : CALENDAR_DAY_INK[look];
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
                  isToday && !isSelected && "ring-2 ring-inset ring-highlight",
                  "hover:brightness-[0.97] dark:hover:brightness-110",
                )}
              >
                <span className={cn("text-xs lg:text-sm font-bold font-outfit leading-none", ink)}>{day.date}</span>

                {/* Dots are the cell's second line. With one dot it sits in the
                    same optical position as the theory/lab grids; with three it
                    wraps to a cluster, which is the signal that the day is
                    worth opening. */}
                {/* Laptops: the first event in words, "+N" for the rest. */}
                {/* Laptops: say why a college-open day has no classes. */}
                {notable.length === 0 && day.noClassReason ? (
                  <span className={cn("hidden lg:block w-full truncate text-xs font-medium leading-tight", ink)}>
                    {shortNoClassReason(day.noClassReason)}
                  </span>
                ) : null}
                {notable.length > 0 ? (
                  <span className={cn("hidden lg:block w-full truncate text-xs font-semibold leading-tight", ink)}>
                    {notable[0].title}
                    {notable.length > 1 ? <span className="font-normal"> +{notable.length - 1}</span> : null}
                  </span>
                ) : null}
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

      {/* The key lives in a sheet (team review): five swatches and four dots
          under every month pushed the page down. */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-text-secondary">
          {KEY_DAYS.slice(0, 3).map(([type, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <DaySwatch type={type} />
              {label}
            </span>
          ))}
        </span>
        <button
          type="button"
          onClick={() => setShowKey(true)}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-secondary hover:text-text-primary"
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
              <p className="font-mono text-xs font-bold uppercase tracking-wide text-text-muted">Day colour</p>
              <ul className="grid gap-2 text-sm font-semibold text-text-primary">
                {KEY_DAYS.map(([type, label, hint]) => (
                  <li key={label} className="flex items-center gap-2.5">
                    <DaySwatch type={type} />
                    <span>
                      {label}
                      <span className="block text-xs font-normal text-text-muted">{hint}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold uppercase tracking-wide text-text-muted">Dots</p>
              <ul className="grid gap-2 text-sm font-semibold text-text-primary">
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
        "calendar-day-swatch inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-[5px] border font-outfit text-xs font-bold leading-none",
        type === "exam" ? CALENDAR_EXAM_TINT : CALENDAR_DAY_TINT[type],
        type === "exam" ? CALENDAR_EXAM_EDGE : CALENDAR_DAY_EDGE[type],
        type === "exam" ? CALENDAR_EXAM_INK : CALENDAR_DAY_INK[type],
      )}
      aria-hidden
    >
      12
    </span>
  );
}

export function MonthGridSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading academic calendar" aria-busy="true">
      <div className="grid grid-cols-7 gap-1" aria-hidden>
        {WEEKDAY_SHORT.map((day) => (
          <div key={day} className="flex h-6 items-center justify-center">
            <Skeleton className="h-3 w-6 rounded" />
          </div>
        ))}
        {Array.from({ length: 35 }, (_, index) => (
          <div key={index} className="flex h-12 items-center justify-center rounded-[10px] sm:h-14 lg:h-24">
            <Skeleton className="h-full w-full rounded-[10px]" />
          </div>
        ))}
      </div>
      <div className="h-3 w-36" aria-hidden>
        <Skeleton className="h-full w-full rounded" />
      </div>
      <span className="sr-only">Loading academic calendar…</span>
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
