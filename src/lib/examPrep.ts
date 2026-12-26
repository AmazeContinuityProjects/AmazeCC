import type { Task } from "@/types/tasks";
import type { ExamRow } from "./examSchedule";

/**
 * Exam week and study tasks (backlog #40 and #44). Pure functions over the
 * exam rows `buildExamRows` already makes; Home renders the result.
 *
 * Exam week starts when the next paper is at most `leadDays` away and lasts
 * until the series' last paper is over. A series is the exam type (CAT1,
 * CAT2, FAT, ...), so a gap day between two papers keeps the mode on.
 */
export interface ExamWeek {
  series: string;
  /** The next paper not yet over (today's counts). */
  next: ExamRow;
  /** Every paper of the series, soonest first, past ones included. */
  papers: ExamRow[];
  done: number;
  /** Whole days from today to the next paper (0 = today). */
  daysToNext: number;
}

const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function examWeek(rows: ExamRow[], now: Date = new Date(), leadDays = 7): ExamWeek | null {
  const next = rows.find((r) => r.date && r.state !== "past");
  if (!next?.date) return null;
  const daysToNext = Math.round((midnight(next.date) - midnight(now)) / DAY);
  if (daysToNext > leadDays) return null;
  const papers = rows.filter((r) => r.examType === next.examType && r.date);
  return {
    series: next.examType,
    next,
    papers,
    done: papers.filter((r) => r.state === "past").length,
    daysToNext,
  };
}

/** A stable id per paper, so planning twice never adds the same task twice. */
export function studyTaskId(row: ExamRow): string {
  const code = String(row.raw?.courseCode ?? "").replace(/[^A-Za-z0-9]/g, "");
  const ymd = row.date
    ? `${row.date.getFullYear()}${String(row.date.getMonth() + 1).padStart(2, "0")}${String(row.date.getDate()).padStart(2, "0")}`
    : "tba";
  return `exam-prep-${row.examType}-${code}-${ymd}`.toLowerCase();
}

export type StudyTaskDraft = Partial<Task> & { id: string; title: string };

/**
 * One revision task per upcoming paper that has no task yet: due the evening
 * before (8 pm), with reminders two evenings before and the evening before
 * (6 pm), skipping reminders already in the past.
 */
export function planStudyTasks(
  rows: ExamRow[],
  existing: Pick<Task, "id">[],
  now: Date = new Date(),
): StudyTaskDraft[] {
  const have = new Set(existing.map((t) => t.id));
  const drafts: StudyTaskDraft[] = [];
  for (const row of rows) {
    if (!row.date || row.state === "past" || row.state === "today") continue;
    const id = studyTaskId(row);
    if (have.has(id)) continue;
    const at = (daysBefore: number, hour: number) => {
      const d = new Date(row.date!);
      d.setDate(d.getDate() - daysBefore);
      d.setHours(hour, 0, 0, 0);
      return d;
    };
    const due = at(1, 20);
    const reminders = [at(2, 18), at(1, 18)].filter((d) => d > now).map((d) => d.toISOString());
    const title = String(row.raw?.courseTitle || row.raw?.courseCode || "Exam");
    drafts.push({
      id,
      title: `Revise ${title} for ${row.examType}`,
      kind: "study",
      courseCode: String(row.raw?.courseCode ?? ""),
      courseTitleSnapshot: row.raw?.courseTitle,
      dueDate: (due > now ? due : (row.startAt ?? row.date)).toISOString(),
      reminders,
      notes: [
        row.raw?.examTime ? `Exam ${row.raw.examTime}` : "",
        row.raw?.venue && row.raw.venue !== "-" ? `Venue ${row.raw.venue}` : "",
        row.raw?.seatNo && row.raw.seatNo !== "-" ? `Seat ${row.raw.seatNo}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  return drafts;
}
