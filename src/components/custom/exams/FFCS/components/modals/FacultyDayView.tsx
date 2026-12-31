"use client";

import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronRight, MapPin } from "lucide-react";
import type { Cell } from "@/lib/buildBands";
import { DAYS } from "@/lib/ffcsConstants";
import { courseAccent } from "@/lib/courseColors";
import SlotDetailSheet from "../../../../timetable/SlotDetailSheet";
import type { AddedCourse, TimetablePeriod } from "@/lib/ffcsTypes";

/**
 * A faculty's week, one day at a time (teammate review, 2026-11-28: on a phone
 * the time x day grid scrolled both ways and the four-line time labels wasted
 * space). Day chips across the top, then that day's classes as a plain
 * vertical list in time order: "8:00–8:50 · A1 · CSE4068 · AB3-210".
 * Back-to-back lab periods of one course are joined into one entry.
 */

const DAY_CHIPS = [
  { id: "mon", short: "Mon", name: "Monday" },
  { id: "tue", short: "Tue", name: "Tuesday" },
  { id: "wed", short: "Wed", name: "Wednesday" },
  { id: "thu", short: "Thu", name: "Thursday" },
  { id: "fri", short: "Fri", name: "Friday" },
] as const;

/** "08:00 AM" / "8:00 AM" -> minutes after midnight. */
function minutes(t: string): number {
  const m = /(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(t);
  if (!m) return 0;
  let h = +m[1];
  if (m[3]?.toUpperCase() === "PM" && h !== 12) h += 12;
  if (m[3]?.toUpperCase() === "AM" && h === 12) h = 0;
  return h * 60 + +m[2];
}
const clock = (min: number) => `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, "0")}`;

interface Entry {
  start: number;
  end: number;
  slots: string[];
  course: AddedCourse;
  half: Cell["half"];
}

export function entriesForDay(
  day: string,
  courses: AddedCourse[],
  periods: { theory: TimetablePeriod[]; lab: TimetablePeriod[] },
): Entry[] {
  const raw: Entry[] = [];
  for (const p of [...periods.theory, ...periods.lab]) {
    const slot = p.days?.[day];
    if (!slot || !p.start || !p.end) continue;
    const start = minutes(p.start);
    const end = minutes(p.end);
    const half = periods.lab.includes(p) ? "lab" : "theory";
    for (const c of courses) {
      if (c.slots.includes(slot)) raw.push({ start, end, slots: [slot], course: c, half });
    }
  }
  raw.sort((a, b) => a.start - b.start);
  // Join consecutive periods of the same course (L1 + L2 -> one lab block).
  const out: Entry[] = [];
  for (const e of raw) {
    const prev = out[out.length - 1];
    if (prev && prev.course.id === e.course.id && prev.half === e.half && e.start - prev.end <= 10) {
      prev.end = Math.max(prev.end, e.end);
      prev.slots.push(...e.slots);
    } else out.push({ ...e, slots: [...e.slots] });
  }
  return out;
}

type FacultyScheduleProps = {
  courses: AddedCourse[];
  periods: { theory: TimetablePeriod[]; lab: TimetablePeriod[] };
};

export default function FacultyDayView({ courses, periods }: FacultyScheduleProps) {
  const byDay = useMemo(
    () => Object.fromEntries(DAY_CHIPS.map((d) => [d.id, entriesForDay(d.id, courses, periods)])),
    [courses, periods],
  ) as Record<string, Entry[]>;

  const [day, setDay] = useState<string>(() => {
    const today = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];
    if (byDay[today]?.length) return today;
    return DAY_CHIPS.find((d) => byDay[d.id]?.length)?.id ?? "mon";
  });
  const list = byDay[day] ?? [];
  const dayName = DAY_CHIPS.find((d) => d.id === day)?.name ?? "";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1" role="tablist" aria-label="Day">
        {DAY_CHIPS.map((d) => {
          const on = d.id === day;
          const count = byDay[d.id]?.length ?? 0;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setDay(d.id)}
              aria-label={`${d.name}: ${count ? `${count} class${count === 1 ? "" : "es"}` : "free"}`}
              className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] font-mono text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                on
                  ? "border-2 border-border-ink bg-secondary text-secondary-foreground shadow-brutal-sm"
                  : count
                    ? "border border-border-muted bg-surface text-text-heading hover:bg-surface-secondary"
                    : "border border-dashed border-border-muted text-text-muted hover:bg-surface-secondary"
              }`}
            >
              {d.short}
              <span
                className={`font-display text-sm font-bold normal-case tracking-normal ${on ? "" : count ? "text-text-heading" : "text-text-muted"}`}
              >
                {count || "Off"}
              </span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-border-muted p-4 text-center text-sm text-text-muted">
          No classes on {dayName}.
        </p>
      ) : (
        <ol className="space-y-2">
          {list.map((e, i) => (
            <li
              key={`${e.course.id}-${e.start}-${i}`}
              className="flex items-stretch gap-3 overflow-hidden rounded-[10px] border border-border-muted bg-surface"
            >
              {/* Course colour stripe, as on Home's timetable. */}
              <span aria-hidden className="w-1.5 shrink-0" style={{ backgroundColor: courseAccent(e.course.code) }} />
              <div className="w-14 shrink-0 py-2.5 font-display tabular-nums leading-tight">
                <span className="block text-sm font-bold text-text-heading">{clock(e.start)}</span>
                <span className="block text-xs text-text-muted">{clock(e.end)}</span>
              </div>
              <div className="min-w-0 flex-1 py-2.5 pr-3">
                <p className="truncate text-sm font-bold text-text-heading">{e.course.title || e.course.code}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
                  <span className="font-mono font-bold text-text-primary">{e.slots.join("+")}</span>
                  {e.course.venue && e.course.venue !== "TBA" ? (
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="h-3 w-3" aria-hidden />
                      {e.course.venue}
                    </span>
                  ) : null}
                  <span className="font-mono">{e.course.code}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const agendaTime = (time: number) => `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;

export function FacultyWeekAgenda({ courses, periods }: FacultyScheduleProps) {
  const [activeCell, setActiveCell] = useState<Cell | null>(null);
  const agenda = useMemo(
    () => DAYS.map((day) => ({ ...day, entries: entriesForDay(day.id, courses, periods) })),
    [courses, periods],
  );

  return (
    <div className="min-w-0 space-y-3" role="region" aria-label="Weekly agenda">
      {agenda.map((day) => (
        <section key={day.id} className="space-y-1">
          <h3 className="px-1 font-title text-sm font-extrabold text-text-heading">{day.name}</h3>
          {day.entries.length ? (
            <ol className="divide-y divide-border-muted rounded-[10px] border border-border-muted bg-surface">
              {day.entries.map((entry, index) => (
                <li key={`${entry.course.id}-${entry.start}-${index}`}>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCell({
                        dayId: day.id,
                        bandIndex: index,
                        bandCount: entry.slots.length,
                        label: entry.slots.join("+"),
                        shortLabel: entry.slots[0],
                        slots: entry.slots,
                        course: entry.course,
                        half: entry.half,
                        kind: "course",
                        blocked: false,
                        partiallyBlocked: false,
                        inGap: false,
                        shadowed: [],
                        startMin: entry.start,
                        endMin: entry.end,
                      })
                    }
                    className="grid min-h-11 w-full min-w-0 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-[9px] border-s-[3px] px-2 py-2 text-left hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    style={{ borderInlineStartColor: courseAccent(entry.course.code) }}
                  >
                    <span className="w-[5.25rem] whitespace-nowrap text-xs font-bold tabular-nums text-text-heading">
                      {agendaTime(entry.start)}–{agendaTime(entry.end)}
                    </span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block text-sm font-bold leading-tight text-text-heading">
                        {entry.course.title || entry.course.code}
                      </span>
                      <span className="block pt-0.5 text-xs text-text-muted">
                        {entry.course.code} · {entry.slots.join("+")} · {entry.course.venue || "TBA"}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-1 text-xs text-text-muted">No classes.</p>
          )}
        </section>
      ))}
      <AnimatePresence>
        {activeCell && (
          <SlotDetailSheet
            cell={activeCell}
            dayName={DAYS.find((day) => day.id === activeCell.dayId)?.name ?? activeCell.dayId}
            onClose={() => setActiveCell(null)}
            backdropZIndex={400}
            panelZIndex={400}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
