/**
 * Calendar files (.ics) for Google Calendar, Apple Calendar and Outlook
 * (owner: "export to phone calendar: timetable and exams"). No server: the
 * file is built on the device and handed to the share sheet or downloaded.
 *
 * - Timetable: one weekly repeating event per class slot, from this week to
 *   the semester's last instructional day (or 17 weeks out without a
 *   calendar), with room and faculty.
 * - Exams: one event per paper with venue, seat and reporting time, and two
 *   alarms (the evening before, and an hour before).
 *
 * Times are written in Asia/Kolkata with a VTIMEZONE block, so a phone set to
 * another zone still shows the right local class time.
 */
import { getAttendanceTimeRange } from "./attendanceTimetable";

const TZ = "Asia/Kolkata";
const DAY_INDEX: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_LONG = [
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

const pad = (n: number) => String(n).padStart(2, "0");
/** Local wall-clock time, no zone suffix: used with TZID. */
const local = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

/** RFC 5545 text escaping. */
export function icsText(s: unknown): string {
  return String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets are folded (continuation lines start with a space). */
function fold(line: string): string {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 73) parts.push((i ? " " : "") + line.slice(i, i + 73));
  return parts.join("\r\n");
}

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZ}`,
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0530",
  "TZOFFSETTO:+0530",
  "TZNAME:IST",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function wrap(events: string[][], name: string, method: "PUBLISH" | "CANCEL" = "PUBLISH"): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AmazeCC//Calendar export//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    `X-WR-CALNAME:${icsText(name)}`,
    `X-WR-TIMEZONE:${TZ}`,
    ...VTIMEZONE,
    ...events.flat(),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Minutes after midnight -> hours/minutes on `day`. */
function at(day: Date, minutes: number): Date {
  const d = new Date(day);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

/** The semester's last instructional day from the academic calendar, if any. */
export function lastInstructionalDay(
  calendars?: { month: string; days: { date: number; events: any[] }[] }[],
): Date | null {
  let last: Date | null = null;
  for (const mo of calendars ?? []) {
    const [name, year] = String(mo.month || "")
      .trim()
      .split(/\s+/);
    const mi = MONTHS_LONG.indexOf((name ?? "").toUpperCase());
    if (mi < 0 || !year) continue;
    for (const day of mo.days ?? []) {
      if ((day.events ?? []).some((e) => e?.type === "Instructional Day")) {
        const d = new Date(+year, mi, day.date);
        if (!last || d > last) last = d;
      }
    }
  }
  return last;
}

export interface TimetableClass {
  courseCode?: string;
  courseTitle?: string;
  courseType?: string;
  slotName?: string;
  slotVenue?: string;
  venue?: string;
  faculty?: string;
  time: string;
}

/** Weekly repeating events for every class in a day -> classes map. */
export function buildTimetableIcs(
  map: Record<string, TimetableClass[]>,
  opts: { until?: Date | null; now?: Date; name?: string } = {},
): string {
  const now = opts.now ?? new Date();
  const until = opts.until && opts.until > now ? opts.until : new Date(now.getTime() + 17 * 7 * 86_400_000);
  const untilUtc = utcStamp(new Date(until.getFullYear(), until.getMonth(), until.getDate(), 23, 59));
  const stamp = utcStamp(now);
  const events: string[][] = [];
  for (const [day, classes] of Object.entries(map)) {
    const dow = DAY_INDEX[day];
    if (dow === undefined) continue;
    // First occurrence: this week's day (today counts), else next week.
    const first = new Date(now);
    first.setHours(0, 0, 0, 0);
    first.setDate(first.getDate() + ((dow - first.getDay() + 7) % 7));
    for (const cls of classes ?? []) {
      const { start, end } = getAttendanceTimeRange(cls.time);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
      const code = String(cls.courseCode || "").replace(/\([LPT]\)$/i, "");
      const room = cls.slotVenue || cls.venue || "";
      events.push(
        [
          "BEGIN:VEVENT",
          `UID:amazecc-class-${icsText(code)}-${day}-${icsText(cls.slotName)}@amazecc.com`,
          `DTSTAMP:${stamp}`,
          `DTSTART;TZID=${TZ}:${local(at(first, start))}`,
          `DTEND;TZID=${TZ}:${local(at(first, end))}`,
          `RRULE:FREQ=WEEKLY;UNTIL=${untilUtc}`,
          `SUMMARY:${icsText(cls.courseTitle || code)}${/lab/i.test(String(cls.courseType || "")) ? " (Lab)" : ""}`,
          room ? `LOCATION:${icsText(room)}` : "",
          `DESCRIPTION:${icsText([code, cls.slotName, cls.faculty].filter(Boolean).join(" · "))}`,
          "END:VEVENT",
        ].filter(Boolean),
      );
    }
  }
  return wrap(events, opts.name ?? "AmazeCC timetable");
}

export interface ExamPaper {
  courseCode?: string;
  courseTitle?: string;
  examDate?: string; // "19-Nov-2026"
  examTime?: string; // "09:30 AM - 12:30 PM"
  reportingTime?: string;
  venue?: string;
  seatLocation?: string;
  seatNo?: string;
}

/** "09:30 AM" -> minutes after midnight. */
function clock(s?: string): number | null {
  const m = /(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(s ?? ""));
  if (!m) return null;
  let h = +m[1];
  if (m[3]?.toUpperCase() === "PM" && h !== 12) h += 12;
  if (m[3]?.toUpperCase() === "AM" && h === 12) h = 0;
  return h * 60 + +m[2];
}

/** One event per paper, with alarms the evening before and an hour before. */
export function buildExamIcs(series: Record<string, ExamPaper[]>, opts: { now?: Date; name?: string } = {}): string {
  return wrap(examEvents(series, opts.now ?? new Date()), opts.name ?? "AmazeCC exams");
}

function examEvents(series: Record<string, ExamPaper[]>, now: Date): string[][] {
  const stamp = utcStamp(now);
  const events: string[][] = [];
  for (const [type, papers] of Object.entries(series)) {
    for (const p of papers ?? []) {
      const dm = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(p.examDate ?? "").trim());
      if (!dm) continue;
      const day = new Date(+dm[3], MONTHS.indexOf(dm[2].toUpperCase()), +dm[1]);
      const [startRaw, endRaw] = String(p.examTime ?? "").split("-");
      const startMin = clock(startRaw) ?? clock(p.reportingTime) ?? 9 * 60;
      const endMin = clock(endRaw) ?? startMin + (/FAT/i.test(type) ? 180 : 90);
      const venue = p.venue && p.venue !== "-" ? p.venue : "";
      const seat = [p.seatLocation, p.seatNo].filter((x) => x && x !== "-").join(" / ");
      events.push(
        [
          "BEGIN:VEVENT",
          `UID:amazecc-exam-${icsText(type)}-${icsText(p.courseCode)}-${local(day)}@amazecc.com`,
          `DTSTAMP:${stamp}`,
          `DTSTART;TZID=${TZ}:${local(at(day, startMin))}`,
          `DTEND;TZID=${TZ}:${local(at(day, endMin))}`,
          `SUMMARY:${icsText(`${type}: ${p.courseTitle || p.courseCode}`)}`,
          venue ? `LOCATION:${icsText(venue)}` : "",
          `DESCRIPTION:${icsText(
            [
              p.courseCode,
              p.reportingTime ? `Report by ${p.reportingTime}` : "",
              venue ? `Venue ${venue}` : "",
              seat ? `Seat ${seat}` : "",
            ]
              .filter(Boolean)
              .join(" · "),
          )}`,
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${icsText(`Tomorrow: ${type} ${p.courseTitle || p.courseCode}`)}`,
          "TRIGGER:-PT15H",
          "END:VALARM",
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${icsText(`${type} in 1 hour${venue ? ` at ${venue}` : ""}`)}`,
          "TRIGGER:-PT1H",
          "END:VALARM",
          "END:VEVENT",
        ].filter(Boolean),
      );
    }
  }
  return events;
}

/** One day of the academic calendar, as the semester export needs it. */
export interface SemesterDay {
  fullDate: Date;
  /** Classes run that day (instructional or short day, no exam suspension). */
  classesRun: boolean;
  /** The weekday timetable the day follows (`MON`…), when reordered. */
  dayOrder?: string | null;
  /** A holiday's name, for the optional all-day event. */
  holidayTitle?: string | null;
}

export interface SemesterIcsOptions {
  timetable: Record<string, TimetableClass[]>;
  /** The academic calendar's days. Empty = no calendar: use the plain week. */
  days: SemesterDay[];
  exams?: Record<string, ExamPaper[]> | null;
  include: { classes: boolean; exams: boolean; holidays: boolean };
  /** Minutes before each class; 0 for no reminder. */
  reminderMinutes: number;
  until?: Date | null;
  now?: Date;
  name?: string;
  /**
   * Version of this export. Re-sending the same UIDs with a higher SEQUENCE
   * makes Apple Calendar and Outlook update the events in place.
   */
  sequence?: number;
  /** Events from the last export that this one no longer has: sent as cancelled. */
  previous?: ExportedEvent[];
}

/** What is remembered about one exported event, to update or remove it later. */
export interface ExportedEvent {
  uid: string;
  /** The DTSTART property as written, e.g. `DTSTART;TZID=Asia/Kolkata:20261201T095000`. */
  start: string;
}

export interface SemesterIcsResult {
  ics: string;
  /** Every event in this file, to remember for a later update or removal. */
  events: ExportedEvent[];
  /** Events from the previous export that this file cancels. */
  cancelled: number;
  counts: { classes: number; exams: number; holidays: number };
  from: Date;
  until: Date;
}

const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const dayKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * The semester as real dated events (user: "add proper features" to Add to
 * calendar). A weekly repeating rule put classes on holidays, exam weeks and
 * the wrong timetable on reordered Saturdays; this walks the dates instead:
 *
 * - a calendar day with classes gets the classes of its day order;
 * - holidays, non-instructional and exam days get none (optionally an
 *   all-day holiday event);
 * - a month the calendar does not cover falls back to the plain week;
 * - exams come from the schedule, with their own two alarms;
 * - an optional reminder before every class.
 *
 * UIDs are per date, so importing again updates rather than duplicates.
 */
export function buildSemesterIcs(o: SemesterIcsOptions): SemesterIcsResult {
  const now = o.now ?? new Date();
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  const until = o.until && o.until >= from ? new Date(o.until) : new Date(from.getTime() + 17 * 7 * 86_400_000);
  until.setHours(0, 0, 0, 0);
  const stamp = utcStamp(now);
  const byKey = new Map(o.days.map((d) => [dayKeyOf(d.fullDate), d]));
  const months = new Set(o.days.map((d) => `${d.fullDate.getFullYear()}-${d.fullDate.getMonth()}`));
  const events: string[][] = [];
  const counts = { classes: 0, exams: 0, holidays: 0 };

  for (let d = new Date(from); d <= until; d.setDate(d.getDate() + 1)) {
    const key = dayKeyOf(d);
    const cal = byKey.get(key);
    if (o.include.holidays && cal?.holidayTitle) {
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const ymd = (x: Date) => dayKeyOf(x).replace(/-/g, "");
      events.push([
        "BEGIN:VEVENT",
        `UID:amazecc-holiday-${ymd(d)}@amazecc.com`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${ymd(d)}`,
        `DTEND;VALUE=DATE:${ymd(next)}`,
        `SUMMARY:${icsText(cal.holidayTitle)}`,
        "TRANSP:TRANSPARENT",
        "END:VEVENT",
      ]);
      counts.holidays++;
    }
    if (!o.include.classes) continue;
    const covered = months.has(`${d.getFullYear()}-${d.getMonth()}`);
    let order: string | null = null;
    if (cal) order = cal.classesRun ? cal.dayOrder || DAY_CODES[d.getDay()] : null;
    else if (!covered) order = DAY_CODES[d.getDay()];
    if (!order) continue;
    for (const cls of o.timetable[order] ?? []) {
      const { start, end } = getAttendanceTimeRange(cls.time);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
      const code = String(cls.courseCode || "").replace(/\([LPT]\)$/i, "");
      const room = cls.slotVenue || cls.venue || "";
      const title = `${cls.courseTitle || code}${/lab/i.test(String(cls.courseType || "")) ? " (Lab)" : ""}`;
      events.push(
        [
          "BEGIN:VEVENT",
          `UID:amazecc-class-${icsText(code)}-${icsText(cls.slotName)}-${key.replace(/-/g, "")}@amazecc.com`,
          `DTSTAMP:${stamp}`,
          `DTSTART;TZID=${TZ}:${local(at(d, start))}`,
          `DTEND;TZID=${TZ}:${local(at(d, end))}`,
          `SUMMARY:${icsText(title)}`,
          room ? `LOCATION:${icsText(room)}` : "",
          `DESCRIPTION:${icsText(
            [code, cls.slotName, cls.faculty, cal?.dayOrder ? `${cal.dayOrder} timetable` : ""]
              .filter(Boolean)
              .join(" · "),
          )}`,
          ...(o.reminderMinutes > 0
            ? [
                "BEGIN:VALARM",
                "ACTION:DISPLAY",
                `DESCRIPTION:${icsText(`${title}${room ? ` in ${room}` : ""}`)}`,
                `TRIGGER:-PT${Math.round(o.reminderMinutes)}M`,
                "END:VALARM",
              ]
            : []),
          "END:VEVENT",
        ].filter(Boolean),
      );
      counts.classes++;
    }
  }

  if (o.include.exams && o.exams) {
    const ex = examEvents(o.exams, now).filter((e) => {
      const start = e.find((l) => l.startsWith("DTSTART"));
      const ymd = start?.split(":")[1]?.slice(0, 8) ?? "";
      return ymd >= dayKeyOf(from).replace(/-/g, "");
    });
    events.push(...ex);
    counts.exams = ex.length;
  }

  const seq = Math.max(0, Math.round(o.sequence ?? 0));
  if (seq > 0) for (const e of events) e.splice(e.indexOf("END:VEVENT"), 0, `SEQUENCE:${seq}`);
  const exported = events.map(eventRef).filter((e): e is ExportedEvent => e !== null);
  const kept = new Set(exported.map((e) => e.uid));
  const dropped = (o.previous ?? []).filter((e) => !kept.has(e.uid));
  events.push(...dropped.map((e) => cancelledEvent(e, seq, stamp)));

  return {
    ics: wrap(events, o.name ?? CALENDAR_NAME),
    events: exported,
    cancelled: dropped.length,
    counts,
    from,
    until,
  };
}

/** The calendar name every export uses, so they land in (and replace) one calendar. */
export const CALENDAR_NAME = "AmazeCC";

function eventRef(lines: string[]): ExportedEvent | null {
  const uid = lines.find((l) => l.startsWith("UID:"))?.slice(4);
  const start = lines.find((l) => l.startsWith("DTSTART"));
  return uid && start ? { uid, start } : null;
}

function cancelledEvent(e: ExportedEvent, seq: number, stamp: string): string[] {
  return [
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${stamp}`,
    e.start,
    `SEQUENCE:${seq}`,
    "STATUS:CANCELLED",
    "SUMMARY:Removed by AmazeCC",
    "END:VEVENT",
  ];
}

/**
 * A file that cancels every event of an earlier export. Outlook and Apple
 * Calendar remove them; Google Calendar ignores cancellations in imported
 * files, which is why the sheet tells Google users to delete the calendar.
 */
export function buildCancelIcs(previous: ExportedEvent[], sequence: number, now = new Date()): string {
  const stamp = utcStamp(now);
  return wrap(
    previous.map((e) => cancelledEvent(e, sequence, stamp)),
    CALENDAR_NAME,
    "CANCEL",
  );
}

export type IcsSaveResult = "opened" | "downloaded";

/** True on Android, where a downloaded .ics needs a short "how to open" note. */
export function isAndroid(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

/**
 * Hand the file to the phone's calendar.
 *
 * - iPhone / iPad: open the file itself; Safari shows Apple Calendar's
 *   "Add all" screen. (A download link only saves it to Files.)
 * - Everywhere else: download it. Android's share sheet does not accept
 *   calendar files, so the caller shows how to open it (owner: "I can't open
 *   this on mobile").
 */
export async function saveIcs(filename: string, ics: string): Promise<IcsSaveResult> {
  if (typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    return "opened";
  }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}
