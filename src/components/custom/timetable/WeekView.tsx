"use client";

/**
 * The full week, drawn like a calendar's week view (owner, 2026-12-20: the
 * old slot matrix printed every empty slot code, ran off the side on laptops
 * and showed "L1+L2" instead of course names on phones).
 *
 * Each class is placed by its real start and end time, so a two-period lab
 * is a tall block and lunch is a visible gap. Colours are the same course
 * accents Home's rows use. Phones get short course names with a key below;
 * tapping a block shows the full details.
 */

import { useEffect, useMemo, useState } from "react";
import { MapPin, User, X } from "lucide-react";
import {
  ATTENDANCE_DAYS,
  buildAttendanceDayCardsMap,
  getAttendanceTimeRange,
  getTodayAttendanceDay,
  type AttendanceDay,
} from "@/lib/attendanceTimetable";
import { COURSE_ACCENTS, courseBaseCode as baseCode } from "@/lib/courseColors";
import { toMinutesInvariant } from "@/lib/social/schedule";
import { facultyDisplayName, shortCourseName } from "@/lib/displayNames";

const DAY_LABEL: Record<AttendanceDay, string> = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
};

const STOP = new Set(["and", "of", "for", "the", "in", "to", "with", "on", "a", "an", "&", "-", "i", "ii", "iii"]);

/** "Data Structures and Algorithms" → "DSA"; "Physics" → "PHYS". */
export function courseAcronym(title: string): string {
  const words = title
    .replace(/[()[\]:,]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function fmt(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = h > 12 ? h - 12 : h;
  return `${h12}:${String(m).padStart(2, "0")}`;
}

/** Hour and its half of the day: [8, "am"], [1, "pm"]. */
function hourParts(min: number): [number, string] {
  const h = Math.floor(min / 60);
  return [h % 12 === 0 ? 12 : h % 12, h < 12 ? "am" : "pm"];
}

function isLab(c: any): boolean {
  return /lab|\(L\)|ELA|LO\b/i.test(`${c?.courseType ?? ""} ${c?.courseCode ?? ""}`);
}

interface Block {
  key: string;
  day: AttendanceDay;
  start: number;
  end: number;
  code: string;
  title: string;
  short: string;
  acronym: string;
  venue: string;
  faculty: string;
  lab: boolean;
  accent: string;
}

/** For each weekday of a real week: whose timetable it follows, or why it has none. */
export type WeekPlan = Partial<Record<AttendanceDay, { follows: AttendanceDay | null; note?: string }>>;

export default function WeekView({
  attendance,
  plan,
  now = new Date(),
  emptyText = "No classes in your timetable yet. Sync attendance, or register courses, and they show up here.",
}: {
  attendance: any[];
  /** Leave out for the usual timetable, the same every week. */
  plan?: WeekPlan;
  now?: Date;
  emptyText?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [clock, setClock] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const { blocks, days, startMin, endMin, courses, hasTimetable } = useMemo(() => {
    const map = buildAttendanceDayCardsMap(attendance ?? []);
    const all: Block[] = [];
    for (const day of ATTENDANCE_DAYS) {
      const follows = plan?.[day] ? plan[day].follows : day;
      if (!follows) continue;
      map[follows].forEach((c: any, i: number) => {
        const { start, end } = getAttendanceTimeRange(c.time);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
        const title = String(c.courseTitle || c.courseCode || "").trim();
        const code = String(c.courseCode || "").trim();
        all.push({
          key: `${day}-${i}`,
          day,
          start,
          end,
          code,
          title,
          short: shortCourseName(title, 22),
          acronym: courseAcronym(title) || code.slice(0, 4),
          venue: String(c.slotVenue || c.venue || "").trim(),
          faculty: facultyDisplayName(typeof c.faculty === "object" ? c.faculty?.name : c.faculty),
          lab: isLab(c),
          accent: "",
        });
      });
    }
    // Mon–Fri always; the weekend only when something is on it.
    const days = ATTENDANCE_DAYS.filter(
      (d) => !["SAT", "SUN"].includes(d) || all.some((b) => b.day === d),
    ) as AttendanceDay[];
    // The whole college day (owner: classes run till ~7:30 pm), so every
    // week uses the same frame and evening slots always fit.
    const day = toMinutesInvariant();
    const first = Math.min(day.earliest, ...all.map((b) => b.start));
    const last = Math.max(day.latest, ...all.map((b) => b.end));
    const startMin = Math.floor(first / 60) * 60;
    const endMin = Math.ceil(last / 30) * 30;
    // Each course its own pastel, in code order (team review: courses shared
    // colours when they came from a hash of the code).
    // Counted over the usual week, so a holiday does not recolour the others.
    const usual = ATTENDANCE_DAYS.flatMap((d) => map[d]);
    const codes = Array.from(new Set(usual.map((c: any) => baseCode(String(c.courseCode || "").trim())))).sort();
    for (const b of all) b.accent = COURSE_ACCENTS[codes.indexOf(baseCode(b.code)) % COURSE_ACCENTS.length];
    const byCode = new Map<string, Block>();
    for (const b of all) {
      // One key row per course: the theory, not its lab, when both exist.
      const k = baseCode(b.code);
      const had = byCode.get(k);
      if (!had || (had.lab && !b.lab)) byCode.set(k, b);
    }
    return { blocks: all, days, startMin, endMin, courses: [...byCode.values()], hasTimetable: usual.length > 0 };
  }, [attendance, plan]);

  if (blocks.length === 0) {
    return (
      <p className="rounded-[14px] border-2 border-dashed border-border-strong p-6 text-center text-sm text-text-muted">
        {plan && hasTimetable ? "No classes this week: holidays, exams or a break." : emptyText}
      </p>
    );
  }

  const today = getTodayAttendanceDay(clock);
  const nowMin = clock.getHours() * 60 + clock.getMinutes();
  const hours: number[] = [];
  for (let m = startMin; m <= endMin; m += 60) hours.push(m);
  const span = endMin - startMin;
  // Minutes → pixels. Phones are tighter; a 50-minute class is still 50px.
  const pct = (m: number) => `${((m - startMin) / span) * 100}%`;
  const picked = blocks.find((b) => b.key === selected) ?? null;
  const totalMin = blocks.reduce((s, b) => s + (b.end - b.start), 0);

  return (
    <div className="space-y-3">
      <p className="font-mono text-xs text-text-muted">
        Days across, times down · {blocks.length} classes, {Math.round((totalMin / 60) * 10) / 10} h{" "}
        {plan ? "this" : "a"} week · tap a class for details
      </p>

      <div className="rounded-[14px] border-2 border-border-ink bg-surface p-1.5 [--wv-mix:30%] dark:[--wv-mix:22%] sm:p-3">
        {/* Day headers */}
        <div
          className="grid gap-0.5 [--wv-time:1.5rem] sm:gap-1.5 sm:[--wv-time:2.75rem]"
          style={{ gridTemplateColumns: `var(--wv-time) repeat(${days.length}, minmax(0, 1fr))` }}
        >
          <span />
          {days.map((d) => {
            const isToday = d === today;
            return (
              <div
                key={d}
                aria-current={isToday ? "date" : undefined}
                className={`rounded-[8px] py-1.5 text-center ${isToday ? "bg-highlight text-highlight-foreground" : ""}`}
              >
                {/* Team review: the per-day class counts were noise. */}
                <div className="font-mono text-xs font-bold uppercase sm:tracking-[0.06em]">{DAY_LABEL[d]}</div>
              </div>
            );
          })}
        </div>

        {/* Time grid */}
        <div
          className="relative mt-1 grid gap-0.5 [--wv-time:1.5rem] h-[calc(var(--wv-h)*1px)] [--wv-h:var(--wv-phone)] sm:gap-1.5 sm:[--wv-time:2.75rem] md:[--wv-h:var(--wv-wide)]"
          style={
            {
              gridTemplateColumns: `var(--wv-time) repeat(${days.length}, minmax(0, 1fr))`,
              "--wv-phone": Math.round(span * 0.9),
              "--wv-wide": Math.round(span * 1.15),
            } as React.CSSProperties
          }
        >
          {/* Hour labels and lines */}
          <div className="relative">
            {hours.map((m) => (
              <span
                key={m}
                className="absolute left-0 flex -translate-y-1/2 flex-col items-start font-mono text-xs leading-none text-text-muted tabular-nums sm:flex-row sm:gap-1"
                style={{ top: pct(m) }}
              >
                {/* Phones: "8" over "am" (team review: "8a" read oddly). */}
                <span>{hourParts(m)[0]}</span>
                <span>{hourParts(m)[1]}</span>
              </span>
            ))}
          </div>
          {days.map((d) => {
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`relative rounded-[8px] ${isToday ? "bg-highlight/10" : "bg-surface-secondary/50"}`}
              >
                {hours.map((m) => (
                  <span
                    key={m}
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border-strong/40"
                    style={{ top: pct(m) }}
                  />
                ))}
                {plan?.[d]?.note ? (
                  <p className="absolute inset-x-1 top-3 z-[1] text-center text-xs font-bold text-text-muted">
                    {plan[d].note}
                  </p>
                ) : null}
                {blocks
                  .filter((b) => b.day === d)
                  .map((b) => {
                    const on = selected === b.key;
                    const tall = b.end - b.start >= 80;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setSelected(on ? null : b.key)}
                        aria-pressed={on}
                        aria-label={`${b.title}, ${DAY_LABEL[d]} ${fmt(b.start)} to ${fmt(b.end)}${b.venue ? `, ${b.venue}` : ""}`}
                        className={`absolute inset-x-px flex cursor-pointer flex-col items-start overflow-hidden rounded-[6px] border-l-4 px-1 py-1 text-left text-text-primary transition-shadow sm:inset-x-0.5 sm:px-2 sm:py-1.5 ${
                          on ? "ring-2 ring-border-ink" : "hover:ring-1 hover:ring-border-ink/60"
                        }`}
                        style={{
                          top: `calc(${pct(b.start)} + 1px)`,
                          height: `calc(${((b.end - b.start) / span) * 100}% - 2px)`,
                          // A tint of the course's pastel with a solid edge (team
                          // review: solid fills looked out of place).
                          background: `color-mix(in srgb, ${b.accent} var(--wv-mix), var(--surface))`,
                          borderLeftColor: b.accent,
                        }}
                      >
                        <span className="w-full text-xs font-bold leading-tight">
                          <span className="block truncate md:hidden">{b.acronym}</span>
                          <span className="hidden md:line-clamp-2">{b.title}</span>
                        </span>
                        {/* Owner: no room on phones, there is no space; tap shows it. */}
                        {b.lab ? <span className="w-full text-xs leading-tight opacity-75 md:hidden">Lab</span> : null}
                        {b.venue ? (
                          <span className="hidden w-full truncate font-mono text-xs leading-tight opacity-75 md:block">
                            {b.venue}
                          </span>
                        ) : null}
                        {tall ? (
                          <span className="hidden w-full truncate font-mono text-xs leading-tight opacity-75 md:block">
                            {fmt(b.start)}–{fmt(b.end)}
                            {b.lab ? " · Lab" : ""}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                {isToday && nowMin > startMin && nowMin < endMin ? (
                  <span
                    aria-label={`Now, ${fmt(nowMin)}`}
                    className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-primary"
                    style={{ top: pct(nowMin) }}
                  >
                    <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-primary" />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Details of the tapped class */}
      {picked ? (
        <div
          className="sticky bottom-2 z-20 rounded-[14px] border-2 border-border-ink bg-surface p-3 pr-12 shadow-brutal-sm"
          style={{ borderLeftWidth: 6, borderLeftColor: picked.accent }}
          role="status"
        >
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Close class details"
            className="absolute right-1 top-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] text-text-muted hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
          <p className="text-sm font-bold text-text-primary">{picked.title}</p>
          <p className="mt-0.5 font-mono text-xs text-text-muted">
            {picked.code} · {DAY_LABEL[picked.day]} {fmt(picked.start)}–{fmt(picked.end)}
            {picked.lab ? " · Lab" : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
            {picked.venue ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {picked.venue}
              </span>
            ) : null}
            {picked.faculty ? (
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" aria-hidden />
                {picked.faculty}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Key: on phones the blocks show short forms (owner: give it
          proper margins and borders). */}
      <div className="overflow-hidden rounded-[14px] border-2 border-border-ink bg-surface">
        <p className="border-b-2 border-border-ink px-3 py-2 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
          Courses ({courses.length})
        </p>
        <ul className="grid divide-y divide-border-muted md:grid-cols-2 md:divide-y-0" aria-label="Courses">
          {courses.map((c) => {
            const base = baseCode(c.code);
            const hasLab = blocks.some((b) => b.lab && baseCode(b.code) === base);
            return (
              <li
                key={c.code}
                className="flex min-w-0 items-center gap-2.5 px-3 py-2 text-sm md:border-b md:border-border-muted"
              >
                <span aria-hidden className="h-4 w-1.5 shrink-0 rounded-full" style={{ background: c.accent }} />
                <span className="w-12 shrink-0 font-mono text-xs font-bold text-text-primary">{c.acronym}</span>
                <span className="min-w-0 flex-1 leading-snug text-text-primary">{c.title}</span>
                {hasLab ? (
                  <span className="shrink-0 rounded-[6px] border border-border-ink px-1.5 font-mono text-xs font-semibold uppercase text-text-muted">
                    Lab
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
