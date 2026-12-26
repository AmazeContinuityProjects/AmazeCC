/**
 * Encrypted class and exam reminders ("option B").
 *
 * The phone works out the next two weeks' reminders, encrypts each one with an
 * AES-GCM key that never leaves this device, and sends the server only
 * `(time, ciphertext)`. At that time the server pushes the ciphertext and the
 * service worker (sw.ts) decrypts it with the same key and shows it. The
 * server never learns course names, rooms or seats.
 *
 * The key lives in IndexedDB as a non-extractable CryptoKey, readable by both
 * the page and the service worker. Clearing site data drops it; the next
 * upload then makes a new key and replaces every pending reminder.
 */
import { isInQuietHours, type ScheduledReminder } from "./taskReminders";
import { getAttendanceTimeRange } from "./attendanceTimetable";

import { cleanKey, serverPushKey, subscribeWithKey } from "./pushSubscription";
import { encryptReminder, reminderKey, type ReminderContent } from "./reminderCrypto";

export type { ReminderContent };

export interface PlannedReminder {
  at: Date;
  title: string;
  body: string;
  url: string;
  tag: string;
}

// ── planning (pure) ──────────────────────────────────────────────────

const DAY_INDEX: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function clock(s?: string): number | null {
  const m = /(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(s ?? ""));
  if (!m) return null;
  let h = +m[1];
  if (m[3]?.toUpperCase() === "PM" && h !== 12) h += 12;
  if (m[3]?.toUpperCase() === "AM" && h === 12) h = 0;
  return h * 60 + +m[2];
}

export interface PlanInput {
  timetable: Record<string, { courseTitle?: string; courseCode?: string; slotVenue?: string; time: string }[]>;
  exams?: Record<
    string,
    {
      courseTitle?: string;
      courseCode?: string;
      examDate?: string;
      examTime?: string;
      reportingTime?: string;
      venue?: string;
      seatNo?: string;
      seatLocation?: string;
    }[]
  >;
  /** Dates with no classes (holidays) as "Y-M-D" keys from `ymd`. */
  noClassDays?: Set<string>;
  /** The semester's last instructional day: no class reminders after it. */
  lastClassDay?: Date | null;
  now?: Date;
  leadMinutes?: number;
  /** No alerts between these times ("22:00" to "07:00"). */
  quiet?: { start: string; end: string } | null;
  days?: number;
  /** False: no notice before each class (the morning one can still list them). */
  classes?: boolean;
  /** Task reminders, already without those in quiet hours (buildReminderQueue). */
  tasks?: ScheduledReminder[];
  /** Assignments and library books (reminderExtras). */
  extra?: PlannedReminder[];
  /** The hour of one notice each morning with the day's classes and what is due. Null or missing: off. */
  morningHour?: number | null;
  /** What the morning notice can list as due that day. */
  dueWork?: { title: string; due: Date }[];
}

/** The tag of the notice that the plan is running out. */
export const RENEW_TAG = "renew";

/** The coming reminders, soonest first. Pure: no clock, storage or network. */
export function planReminders(input: PlanInput): PlannedReminder[] {
  const now = input.now ?? new Date();
  const lead = input.leadMinutes ?? 10;
  // Two weeks, so reminders keep coming if AmazeCC is not opened for a while.
  const days = input.days ?? 14;
  const out: PlannedReminder[] = [];
  const classDays = new Map<string, { start: number; name: string; time: string; room: string }[]>();

  for (let i = 0; i < days; i++) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + i);
    if (input.noClassDays?.has(ymd(day))) continue;
    if (input.lastClassDay && day.getTime() > new Date(input.lastClassDay).setHours(23, 59, 59, 999)) break;
    const key = Object.keys(DAY_INDEX).find((k) => DAY_INDEX[k] === day.getDay())!;
    for (const cls of input.timetable[key] ?? []) {
      const { start } = getAttendanceTimeRange(cls.time);
      if (!Number.isFinite(start)) continue;
      const name = cls.courseTitle || String(cls.courseCode || "").replace(/\([LPT]\)$/i, "");
      const onDay = classDays.get(ymd(day)) ?? [];
      onDay.push({ start, name, time: cls.time.split("-")[0].trim(), room: cls.slotVenue || "" });
      classDays.set(ymd(day), onDay);
      const at = new Date(day.getTime() + (start - lead) * 60_000);
      if (input.classes === false || at <= now) continue;
      out.push({
        at,
        title: `${name} in ${lead} min`,
        body: [cls.time.replace("-", "–"), cls.slotVenue].filter(Boolean).join(" · "),
        url: "/?tab=calendar",
        tag: `class-${ymd(day)}-${cls.time}`,
      });
    }
  }

  // Exam days suspend the timetable: drop class reminders on them (teammate:
  // "why is there a class notification during exam").
  const examDays = new Set<string>();
  for (const papers of Object.values(input.exams ?? {})) {
    for (const p of papers ?? []) {
      const dm = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(p.examDate ?? "").trim());
      if (dm) examDays.add(ymd(new Date(+dm[3], MONTHS.indexOf(dm[2].toUpperCase()), +dm[1])));
    }
  }
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].tag.startsWith("class-") && examDays.has(ymd(out[i].at))) out.splice(i, 1);
  }

  for (const [type, papers] of Object.entries(input.exams ?? {})) {
    for (const p of papers ?? []) {
      const dm = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(p.examDate ?? "").trim());
      if (!dm) continue;
      const day = new Date(+dm[3], MONTHS.indexOf(dm[2].toUpperCase()), +dm[1]);
      const start = clock(String(p.examTime ?? "").split("-")[0]) ?? clock(p.reportingTime) ?? 9 * 60;
      const name = p.courseTitle || p.courseCode || "Exam";
      const venue = p.venue && p.venue !== "-" ? p.venue : "";
      const seat = [p.seatLocation, p.seatNo].filter((x) => x && x !== "-").join(" / ");
      const detail = [p.reportingTime ? `Report ${p.reportingTime}` : "", venue, seat ? `Seat ${seat}` : ""]
        .filter(Boolean)
        .join(" · ");
      const eve = new Date(day.getTime() - 5 * 3_600_000); // 7 pm the day before
      const hour = new Date(day.getTime() + (start - 60) * 60_000);
      for (const [at, title, suffix] of [
        [eve, `Tomorrow: ${type} ${name}`, "eve"],
        [hour, `${type} in 1 hour: ${name}`, "1h"],
      ] as const) {
        if (at > now && at.getTime() - now.getTime() < 15 * 86_400_000) {
          out.push({ at, title, body: detail, url: "/?tab=academics-schedule", tag: `exam-${p.courseCode}-${suffix}` });
        }
      }
    }
  }
  if (input.morningHour) {
    for (let i = 0; i < days; i++) {
      const day = new Date(now);
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() + i);
      const key = ymd(day);
      if (examDays.has(key)) continue; // exams have their own notice
      let at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), input.morningHour);
      const q = input.quiet;
      if (q && isInQuietHours(at.getTime(), q.start, q.end)) {
        // Wait for quiet hours to end instead of dropping it.
        const [h, m] = q.end.split(":").map(Number);
        at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h || 0, m || 0);
      }
      if (at <= now) continue;
      const list = (classDays.get(key) ?? []).sort((x, y) => x.start - y.start);
      const due = (input.dueWork ?? []).filter((w) => ymd(w.due) === key && w.due > at);
      if (!list.length && !due.length) continue;
      // Quiet hours that end late: too late to announce a first class that has begun.
      if (list.length && !due.length && day.getTime() + list[0].start * 60_000 <= at.getTime()) continue;
      const [first, ...rest] = list;
      const parts = [
        list.length === 1 ? "1 class" : list.length ? `${list.length} classes` : "",
        due.length ? `${due.length} due` : "",
      ].filter(Boolean);
      const body = [
        first ? `First: ${first.name} at ${first.time}${first.room ? `, ${first.room}` : ""}` : "",
        rest.length ? `Then ${rest.map((c) => c.name).join(", ")}` : "",
        due.length ? `Due today: ${due.map((w) => w.title).join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(". ");
      out.push({
        at,
        title: `Today: ${parts.join(", ")}`,
        // Push services refuse long messages.
        body: body.length > 300 ? `${body.slice(0, 299)}…` : body,
        url: "/?tab=calendar",
        tag: `morning-${key}`,
      });
    }
  }

  const horizon = now.getTime() + days * 86_400_000;
  out.push(...(input.extra ?? []).filter((r) => r.at > now && r.at.getTime() <= horizon));
  for (const t of input.tasks ?? []) {
    if (t.triggerTime <= now.getTime() || t.triggerTime > horizon) continue;
    out.push({
      at: new Date(t.triggerTime),
      title: t.taskTitle,
      body: t.kind === "due_lead" ? "This task is due soon." : "You asked to be reminded about this task.",
      url: "/?tab=tools-tasks",
      tag: `task-${t.taskId}-${t.triggerTime}`,
    });
  }

  const { quiet } = input;
  const plan = out
    .filter((r) => !quiet || !isInQuietHours(r.at.getTime(), quiet.start, quiet.end))
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 199);

  // Classes go on after the plan ends: ask the student to open the app before it does.
  const last = new Date(now);
  last.setDate(last.getDate() + days - 1);
  last.setHours(18, 0, 0, 0);
  const moreClasses =
    (input.classes !== false || !!input.morningHour) &&
    Object.values(input.timetable).some((d) => d.length > 0) &&
    !(input.lastClassDay && new Date(input.lastClassDay).getTime() <= last.getTime());
  if (days >= 7 && moreClasses && !(quiet && isInQuietHours(last.getTime(), quiet.start, quiet.end))) {
    plan.push({
      at: last,
      title: "Open AmazeCC to keep your reminders",
      body: "They are set two weeks ahead, and yours are about to run out.",
      url: "/",
      tag: RENEW_TAG,
    });
    plan.sort((a, b) => a.at.getTime() - b.at.getTime());
  }
  return plan;
}

/** Holidays from the academic calendar, as `ymd` keys. */
export function holidaysFromCalendar(
  calendars?: { month: string; days: { date: number; events: any[] }[] }[],
): Set<string> {
  const LONG = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
  ];
  const set = new Set<string>();
  for (const mo of calendars ?? []) {
    const [name, year] = String(mo.month || "")
      .trim()
      .split(/\s+/);
    const mi = LONG.indexOf((name ?? "").toUpperCase());
    if (mi < 0 || !year) continue;
    for (const d of mo.days ?? []) {
      if ((d.events ?? []).some((e) => e?.type === "Holiday")) set.add(ymd(new Date(+year, mi, d.date)));
    }
  }
  return set;
}

// ── upload ───────────────────────────────────────────────────────────

export const REMINDERS_PREF = "amazecc_reminders";

/** On by default once notifications are allowed; "off" from Settings. */
export function remindersWanted(): boolean {
  try {
    return localStorage.getItem(REMINDERS_PREF) !== "off";
  } catch {
    return true;
  }
}

export type UploadResult = "sent" | "no-subscription" | "unsupported" | "off" | "failed";

/** Where the last upload's result is kept, so Settings can say what really works. */
export const REMINDERS_STATE = "amazecc_reminders_state";

/** The day the last upload reaches to, as an ISO time; empty when nothing was planned. */
export const REMINDERS_UNTIL = "amazecc_reminders_until";
/** Fired on `window` after each upload, so Settings shows the new state. */
export const REMINDERS_EVENT = "amazecc-reminders-state";

export function saveReminderState(state: UploadResult, plan: PlannedReminder[]): void {
  try {
    localStorage.setItem(REMINDERS_STATE, state);
    localStorage.setItem(REMINDERS_UNTIL, plan.length ? plan[plan.length - 1].at.toISOString() : "");
  } catch {}
  window.dispatchEvent(new Event(REMINDERS_EVENT));
}

/**
 * Asks the server to push a test to this phone, the same way a real reminder
 * comes. "unsupported" means the server does not send reminders.
 */
export async function sendServerTest(silent = false): Promise<"sent" | "unsupported"> {
  const reg = await navigator.serviceWorker.ready;
  const serverKey = await serverPushKey();
  if (!serverKey) return "unsupported";
  const { endpoint, keys } = (await subscribeWithKey(reg, serverKey)).toJSON();
  const c = await encryptReminder(await reminderKey(), {
    title: "Reminders work",
    body: "Our server sent this one, the same way your class reminders come.",
    url: "/",
    tag: "test",
    ...(silent ? { silent } : {}),
  });
  const { apiRequest } = await import("./sync-engine/request-layer");
  await apiRequest("notifications/reminders/test", {
    method: "POST",
    body: { endpoint, p256dh: keys?.p256dh, auth: keys?.auth, c },
  });
  return "sent";
}

export async function uploadReminders(
  plan: PlannedReminder[],
  silent = false,
  customKey?: string,
): Promise<UploadResult> {
  if (!remindersWanted()) return "off";
  // Signed up with the student's own key: only their server can send to it.
  if (cleanKey(customKey)) return "unsupported";
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !crypto?.subtle) return "unsupported";
  const reg = await navigator.serviceWorker.getRegistration();
  let sub = await reg?.pushManager?.getSubscription();
  if (!reg || !sub) return "no-subscription";
  try {
    const serverKey = await serverPushKey();
    if (!serverKey) return "unsupported";
    // Signed up with another key: this server's pushes would be refused, so sign up again.
    sub = await subscribeWithKey(reg, serverKey);
  } catch {
    return "failed";
  }
  const json = sub.toJSON() as { endpoint?: string; keys?: { auth?: string; p256dh?: string } } | undefined;
  if (!json?.endpoint || !json.keys?.auth || !json.keys.p256dh) return "no-subscription";
  const key = await reminderKey();
  const reminders = await Promise.all(
    plan.map(async (r) => ({
      at: r.at.toISOString(),
      c: await encryptReminder(key, {
        title: r.title,
        body: r.body,
        url: r.url,
        tag: r.tag,
        ...(silent ? { silent } : {}),
      }),
    })),
  );
  try {
    const { apiRequest } = await import("./sync-engine/request-layer");
    await apiRequest("notifications/reminders", {
      method: "POST",
      body: { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, reminders },
    });
    return "sent";
  } catch (e) {
    // The live API may not have the route yet (it needs a deploy): stay quiet.
    return /404|not found/i.test(String((e as Error)?.message)) ? "unsupported" : "failed";
  }
}
