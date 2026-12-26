import type { Loan } from "./libraries/koha";
import { moodleDue, moodleName } from "./moodleDue";
import type { PlannedReminder } from "./reminders";

/**
 * Reminders for Moodle work: 6 pm the evening before, and two hours before.
 * Most work closes at 11:59 pm, so "24 hours before" would fall in quiet hours.
 */
export function assignmentReminders(moodle: unknown, tasks: { moodleUrl?: string }[] = []): PlannedReminder[] {
  if (!Array.isArray(moodle)) return [];
  // Added to Tasks: the task reminds already.
  const asTasks = new Set(tasks.map((t) => t.moodleUrl).filter(Boolean));
  return moodle.flatMap((item) => {
    if (!item || item.done || item.hidden || (item.url && asTasks.has(item.url))) return [];
    const due = moodleDue(item);
    const { title, course } = moodleName(item.name ?? item.title);
    if (!due || !title) return [];
    const time = due.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    const id = String(item.url || `${title}-${due.getTime()}`);
    const make = (at: Date, when: string) => ({
      at,
      title: `${title} is due ${when}`,
      body: [course, `Closes at ${time}`].filter(Boolean).join(" · "),
      url: "/?tab=tools-tasks",
      tag: `moodle-${id}-${when}`,
    });
    return [
      make(new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, 18, 0), "tomorrow"),
      make(new Date(due.getTime() - 2 * 3_600_000), "in 2 hours"),
    ];
  });
}

/** Unfinished Moodle work and tasks, for the morning notice. */
export function dueWork(
  moodle: unknown,
  tasks: { title?: string; dueDate?: string; status?: string; moodleUrl?: string }[] = [],
): { title: string; due: Date }[] {
  const asTasks = new Set(tasks.map((t) => t.moodleUrl).filter(Boolean));
  const fromMoodle = (Array.isArray(moodle) ? moodle : []).flatMap((item) => {
    if (!item || item.done || item.hidden || (item.url && asTasks.has(item.url))) return [];
    const due = moodleDue(item);
    const { title } = moodleName(item.name ?? item.title);
    return due && title ? [{ title, due }] : [];
  });
  const fromTasks = tasks.flatMap((t) => {
    if (!t.dueDate || !t.title || t.status === "done") return [];
    const due = new Date(t.dueDate);
    return Number.isNaN(due.getTime()) ? [] : [{ title: t.title, due }];
  });
  return [...fromMoodle, ...fromTasks];
}

/** Reminders for library books: the evening before, and the morning they are due. */
export function loanReminders(loans: Loan[]): PlannedReminder[] {
  const byDay = new Map<string, Loan[]>();
  for (const l of loans) if (/^\d{4}-\d{2}-\d{2}$/.test(l.due)) byDay.set(l.due, [...(byDay.get(l.due) ?? []), l]);
  return [...byDay].flatMap(([due, books]) => {
    const [y, m, d] = due.split("-").map(Number);
    const what = books.length === 1 ? books[0].title : `${books.length} library books`;
    const make = (at: Date, when: string) => ({
      at,
      title: `Return ${what} ${when}`,
      body: books.length === 1 ? "Or renew it at the library." : books.map((b) => b.title).join(", "),
      url: "/?tab=libraries",
      tag: `library-${due}-${when}`,
    });
    return [make(new Date(y, m - 1, d - 1, 18, 0), "tomorrow"), make(new Date(y, m - 1, d, 9, 0), "today")];
  });
}
