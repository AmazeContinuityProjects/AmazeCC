"use client";

import { BookOpenCheck, Calculator, ChevronRight, ListChecks } from "lucide-react";
import type { ExamWeek } from "@/lib/examPrep";
import type { ExamRow } from "@/lib/examSchedule";
import { PRIMARY_BUTTON } from "@/lib/uiTokens";

const dayLabel = (d: Date | null) =>
  d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "Date TBA";

const usable = (v: unknown) => (v && v !== "-" ? String(v) : "");

function where(row: ExamRow): string {
  const r = row.raw ?? {};
  return [usable(r.examTime), usable(r.venue), usable(r.seatNo) ? `Seat ${r.seatNo}` : ""].filter(Boolean).join(" // ");
}

/**
 * Exam week on Home (backlog #40): from a week before a series until its last
 * paper, the next paper leads with a countdown and where to sit, the rest of
 * the series follows, and one button plans revision tasks (#44).
 */
export default function ExamWeekCard({
  week,
  plannable,
  onAddTasks,
  onOpenTasks,
  onOpenSchedule,
  onMarksNeeded,
}: {
  week: ExamWeek;
  /** Papers that do not have a revision task yet. */
  plannable: number;
  onAddTasks: () => void;
  onOpenTasks: () => void;
  onOpenSchedule: () => void;
  /** FAT papers: open the grade predictor on this course (marks needed per grade). */
  onMarksNeeded?: (courseCode: string) => void;
}) {
  const { next, papers, done, daysToNext, series } = week;
  const later = papers.filter((p) => p !== next && p.state !== "past").slice(0, 3);
  const count = daysToNext === 0 ? "Today" : daysToNext === 1 ? "Tomorrow" : `In ${daysToNext} days`;

  return (
    <section
      aria-label={`${series} exam week`}
      className="rounded-[14px] border-2 border-border-ink bg-teal p-4 text-cream shadow-brutal-md dark:bg-surface-tertiary dark:text-text-primary"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] opacity-80">
          {series} {"// exam week"}
        </p>
        <p className="font-mono text-xs font-semibold opacity-80">
          {done} of {papers.length} done
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenSchedule}
        className="mt-2 flex w-full cursor-pointer items-start gap-3 rounded-[10px] text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display text-3xl font-bold leading-none text-highlight">{count}</span>
          <span className="mt-1.5 block font-sans text-lg font-bold leading-tight">
            {next.raw?.courseTitle || next.raw?.courseCode}
          </span>
          <span className="mt-0.5 block font-mono text-xs opacity-85">
            {dayLabel(next.date)}
            {where(next) ? ` // ${where(next)}` : ""}
          </span>
        </span>
        <ChevronRight className="mt-1 h-5 w-5 shrink-0" aria-hidden />
      </button>

      {/* FAT decides the grade: what you need in it, per grade, is one tap
          away in the grade predictor (owner, suggestion 7). */}
      {onMarksNeeded && /FAT/i.test(series) && next.raw?.courseCode ? (
        <button
          type="button"
          onClick={() => onMarksNeeded(String(next.raw.courseCode))}
          className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-current/40 px-3 font-mono text-xs font-bold uppercase tracking-[0.06em]"
        >
          <Calculator className="h-4 w-4" aria-hidden />
          Marks needed for each grade
        </button>
      ) : null}

      {later.length ? (
        <ul className="mt-3 space-y-1 border-t-2 border-current/20 pt-2">
          {later.map((p) => (
            <li key={p.key} className="flex items-baseline gap-3 text-sm">
              <span className="w-24 shrink-0 font-mono text-xs opacity-80">{dayLabel(p.date)}</span>
              <span className="min-w-0 truncate font-semibold">{p.raw?.courseTitle || p.raw?.courseCode}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3">
        {plannable > 0 ? (
          <button type="button" onClick={onAddTasks} className={`w-full justify-center ${PRIMARY_BUTTON}`}>
            <BookOpenCheck className="h-4 w-4" aria-hidden />
            Plan revision ({plannable} {plannable === 1 ? "task" : "tasks"})
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenTasks}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-current/40 font-mono text-xs font-bold uppercase tracking-[0.06em]"
          >
            <ListChecks className="h-4 w-4" aria-hidden />
            Revision planned · open tasks
          </button>
        )}
      </div>
    </section>
  );
}
