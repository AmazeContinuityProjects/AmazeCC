import type { PomodoroSession, Task } from "@/types/tasks";

export interface CourseFocus {
  /** Course code, or "" for sessions not tied to a course. */
  courseCode: string;
  label: string;
  minutes: number;
  sessions: number;
}

/**
 * Focus minutes per course over the last `days` days (backlog #47). A
 * session counts its finished rounds × focus length; its course comes from
 * the task it was bound to. Biggest first; "Other focus" last.
 */
export function focusByCourse(
  sessions: PomodoroSession[],
  tasks: Pick<Task, "id" | "courseCode" | "courseTitleSnapshot">[],
  now: Date = new Date(),
  days = 7,
): { total: number; courses: CourseFocus[] } {
  const since = now.getTime() - days * 86_400_000;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const acc = new Map<string, CourseFocus>();
  let total = 0;
  for (const s of sessions) {
    const at = new Date(s.startedAt).getTime();
    if (!Number.isFinite(at) || at < since || at > now.getTime()) continue;
    const minutes = Math.max(0, s.roundsDone) * Math.max(0, s.focusMin);
    if (!minutes) continue;
    const task = s.taskId ? byId.get(s.taskId) : undefined;
    const code = task?.courseCode || "";
    const row = acc.get(code) ?? {
      courseCode: code,
      label: code ? task?.courseTitleSnapshot || code : "Other focus",
      minutes: 0,
      sessions: 0,
    };
    row.minutes += minutes;
    row.sessions += 1;
    acc.set(code, row);
    total += minutes;
  }
  const courses = [...acc.values()].sort((a, b) =>
    !a.courseCode !== !b.courseCode ? (a.courseCode ? -1 : 1) : b.minutes - a.minutes,
  );
  return { total, courses };
}

/** 95 -> "1 h 35 min", 40 -> "40 min". */
export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`;
}
