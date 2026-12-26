"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, CalendarX2, Download, ImageIcon, RefreshCw, Share2 } from "lucide-react";
import BottomSheet from "../shared/BottomSheet";
import CalendarExportNote from "../shared/CalendarExportNote";
import { SegmentedControl, ToggleRow } from "../shared/primitives";
import { PRIMARY_BUTTON } from "@/lib/uiTokens";
import {
  buildCancelIcs,
  buildSemesterIcs,
  isAndroid,
  saveIcs,
  type ExamPaper,
  type SemesterDay,
  type TimetableClass,
} from "@/lib/ics";
import {
  clearCalendarExport,
  readCalendarExport,
  saveCalendarExport,
  type CalendarExportRecord,
} from "@/lib/calendarExportRecord";
import { downloadTimetablePng, drawTimetablePng, shareTimetablePng, type ImageClass } from "@/lib/timetableImage";

const SECONDARY_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-4 font-mono text-sm font-bold uppercase tracking-[0.06em] text-text-primary shadow-brutal-sm brutal-press cursor-pointer disabled:opacity-60";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * "Add to calendar", with choices (user: "add proper features"). Real dated
 * events for the rest of the semester: holidays, exam days and day-order
 * swaps are already applied, so the phone's calendar matches the college's.
 */
export function CalendarExportSheet({
  timetable,
  days,
  exams,
  until,
  onClose,
}: {
  timetable: Record<string, TimetableClass[]>;
  days: SemesterDay[];
  exams: Record<string, ExamPaper[]> | null;
  until: Date | null;
  onClose: () => void;
}) {
  const [classes, setClasses] = useState(true);
  const [withExams, setWithExams] = useState(Boolean(exams));
  const [holidays, setHolidays] = useState(days.length > 0);
  const [reminder, setReminder] = useState<"0" | "5" | "10" | "15">("10");
  const [note, setNote] = useState<string | null>(null);
  const [record, setRecord] = useState<CalendarExportRecord | null>(() =>
    typeof window === "undefined" ? null : readCalendarExport(),
  );
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const sequence = record ? record.sequence + 1 : 0;

  const result = useMemo(
    () =>
      buildSemesterIcs({
        timetable,
        days,
        exams,
        include: { classes, exams: withExams, holidays },
        reminderMinutes: Number(reminder),
        until,
        sequence,
        previous: record?.events,
      }),
    [timetable, days, exams, classes, withExams, holidays, reminder, until, sequence, record],
  );
  const total = result.counts.classes + result.counts.exams + result.counts.holidays;

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="home-calendar-export"
      maxWidth="max-w-md"
      title="Add to calendar"
      subtitle="Google Calendar, Apple Calendar or Outlook"
      icon={<CalendarPlus className="h-5 w-5" />}
      accent="bg-secondary border-border-ink text-secondary-foreground"
    >
      <div className="space-y-4 pb-2">
        {record ? (
          <div className="rounded-[12px] border-2 border-border-ink bg-surface-secondary p-3">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted">
              Already in your calendar
            </p>
            <p className="mt-1 text-sm text-text-primary">
              {record.events.length} events added on{" "}
              {new Date(record.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.
              Updating replaces them instead of adding copies.
            </p>
            {confirmRemove ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-text-primary">
                  This downloads a file that removes those {record.events.length} events. Open it with the same calendar
                  app.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setConfirmRemove(false)} className={SECONDARY_BUTTON}>
                    Keep them
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await saveIcs("AmazeCC-remove.ics", buildCancelIcs(record.events, sequence));
                      clearCalendarExport();
                      setRecord(null);
                      setConfirmRemove(false);
                      setDone("Removal file ready. In Google Calendar, delete the AmazeCC calendar instead.");
                      setNote(r === "downloaded" && isAndroid() ? "AmazeCC-remove.ics" : null);
                    }}
                    className={`${SECONDARY_BUTTON} !bg-danger-surface !text-danger-foreground`}
                  >
                    <CalendarX2 className="h-4 w-4" aria-hidden />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDone(null);
                  setConfirmRemove(true);
                }}
                className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-danger-foreground underline underline-offset-4"
              >
                <CalendarX2 className="h-4 w-4" aria-hidden />
                Remove from calendar
              </button>
            )}
          </div>
        ) : null}

        {done ? (
          <p
            role="status"
            className="rounded-[10px] border-2 border-border-ink bg-success-surface px-3 py-2 text-sm text-success-foreground"
          >
            {done}
          </p>
        ) : null}

        <div className="divide-y-2 divide-border-muted rounded-[12px] border-2 border-border-ink bg-surface">
          <ToggleRow
            className="px-3"
            title="Classes"
            description={`${result.counts.classes || "No"} classes, ${fmt(result.from)} to ${fmt(result.until)}`}
            checked={classes}
            onCheckedChange={setClasses}
          />
          <ToggleRow
            className="px-3"
            title="Exams"
            description={
              exams
                ? `${result.counts.exams} upcoming, with reminders the evening before and an hour before`
                : "No exam schedule synced yet"
            }
            checked={withExams && Boolean(exams)}
            onCheckedChange={setWithExams}
            disabled={!exams}
          />
          <ToggleRow
            className="px-3"
            title="Holidays"
            description={
              days.length
                ? `${result.counts.holidays} all-day events from the academic calendar`
                : "No academic calendar synced yet"
            }
            checked={holidays && days.length > 0}
            onCheckedChange={setHolidays}
            disabled={days.length === 0}
          />
        </div>

        {classes ? (
          <div className="space-y-2">
            <p className="px-1 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted">
              Remind me before class
            </p>
            <SegmentedControl
              grow
              options={[
                { value: "0" as const, label: "Off" },
                { value: "5" as const, label: "5 min" },
                { value: "10" as const, label: "10 min" },
                { value: "15" as const, label: "15 min" },
              ]}
              value={reminder}
              onChange={setReminder}
            />
          </div>
        ) : null}

        <p className="px-1 text-xs leading-relaxed text-text-muted">
          {days.length
            ? "Holidays, exam days and day-order swaps from the academic calendar are already applied."
            : "No academic calendar yet, so classes follow your usual week."}
        </p>

        <details className="rounded-[10px] border-2 border-border-muted px-3 py-2 text-sm text-text-secondary">
          <summary className="min-h-8 cursor-pointer font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-primary">
            Updating or removing later
          </summary>
          <ul className="mt-2 space-y-2 leading-relaxed">
            <li>
              <span className="font-semibold text-text-primary">Apple Calendar, Outlook:</span> open the update file and
              the same events change in place. The remove file deletes them.
            </li>
            <li>
              <span className="font-semibold text-text-primary">Google Calendar:</span> it ignores updates in files.
              Create a calendar called AmazeCC (Settings, Add calendar) and import into it. To replace or remove, delete
              that calendar and add again.
            </li>
          </ul>
        </details>

        {note ? <CalendarExportNote file={note} onClose={() => setNote(null)} /> : null}

        <button
          type="button"
          disabled={total === 0}
          onClick={async () => {
            const r = await saveIcs(record ? "AmazeCC-update.ics" : "AmazeCC-semester.ics", result.ics);
            const next = { at: new Date().toISOString(), sequence, events: result.events };
            saveCalendarExport(next);
            setRecord(next);
            setConfirmRemove(false);
            setDone(
              record
                ? `Update ready: ${total} events${result.cancelled ? `, ${result.cancelled} old ones cancelled` : ""}.`
                : null,
            );
            setNote(
              r === "downloaded" && isAndroid() ? (record ? "AmazeCC-update.ics" : "AmazeCC-semester.ics") : null,
            );
          }}
          className={`w-full justify-center cursor-pointer disabled:opacity-50 ${PRIMARY_BUTTON}`}
        >
          {record ? <RefreshCw className="h-4 w-4" aria-hidden /> : <CalendarPlus className="h-4 w-4" aria-hidden />}
          {total ? (record ? `Update calendar (${total} events)` : `Add ${total} events`) : "Nothing to add"}
        </button>
      </div>
    </BottomSheet>
  );
}

/**
 * "Share as image", with a live preview (user: "add proper features"). A
 * portrait layout made for a phone screen and WhatsApp, or the wide grid;
 * light or dark; rooms on or off; the whole week or just one day.
 */
export function ShareImageSheet({
  timetable,
  subtitle,
  dayCode,
  onClose,
}: {
  timetable: Record<string, ImageClass[]>;
  subtitle?: string;
  /** The day selected on Home, for the "one day" option. */
  dayCode: string;
  onClose: () => void;
}) {
  const [layout, setLayout] = useState<"phone" | "wide">("phone");
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  const [range, setRange] = useState<"week" | "day">("week");
  const [rooms, setRooms] = useState(true);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    setBusy(true);
    drawTimetablePng(timetable, {
      title: range === "day" ? `My ${dayName(dayCode)}` : "My timetable",
      subtitle,
      layout,
      theme,
      rooms,
      days: range === "day" ? [dayCode] : undefined,
    })
      .then((b) => {
        if (cancelled) return;
        made = URL.createObjectURL(b);
        setBlob(b);
        setUrl(made);
      })
      .finally(() => !cancelled && setBusy(false));
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [timetable, subtitle, layout, theme, rooms, range, dayCode]);

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="home-share-image"
      maxWidth="max-w-md"
      title="Share as image"
      subtitle="A clean picture of your timetable"
      icon={<ImageIcon className="h-5 w-5" />}
      accent="bg-secondary border-border-ink text-secondary-foreground"
    >
      <div className="space-y-4 pb-2">
        <div className="flex max-h-[38vh] justify-center overflow-auto rounded-[12px] border-2 border-border-ink bg-surface-secondary p-2">
          {url ? (
            <img
              src={url}
              alt="Preview of the timetable picture"
              className={`h-auto rounded-[6px] ${layout === "phone" ? "w-2/3" : "w-full"} ${busy ? "opacity-60" : ""}`}
            />
          ) : (
            <p className="py-10 font-mono text-xs uppercase tracking-[0.06em] text-text-muted">Drawing…</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SegmentedControl
            grow
            options={[
              { value: "phone" as const, label: "Phone" },
              { value: "wide" as const, label: "Wide" },
            ]}
            value={layout}
            onChange={setLayout}
          />
          <SegmentedControl
            grow
            options={[
              { value: "light" as const, label: "Light" },
              { value: "dark" as const, label: "Dark" },
            ]}
            value={theme}
            onChange={setTheme}
          />
          <SegmentedControl
            grow
            options={[
              { value: "week" as const, label: "Week" },
              { value: "day" as const, label: dayName(dayCode).slice(0, 3) },
            ]}
            value={range}
            onChange={setRange}
          />
          <SegmentedControl
            grow
            options={[
              { value: "on" as const, label: "Rooms" },
              { value: "off" as const, label: "No rooms" },
            ]}
            value={rooms ? "on" : "off"}
            onChange={(v) => setRooms(v === "on")}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!blob}
            onClick={() => blob && downloadTimetablePng(blob)}
            className={SECONDARY_BUTTON}
          >
            <Download className="h-4 w-4" aria-hidden />
            Save
          </button>
          <button
            type="button"
            disabled={!blob}
            onClick={() => blob && void shareTimetablePng(blob)}
            className={`justify-center cursor-pointer disabled:opacity-50 ${PRIMARY_BUTTON}`}
          >
            <Share2 className="h-4 w-4" aria-hidden />
            Share
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

function dayName(code: string): string {
  return (
    { MON: "Monday", TUE: "Tuesday", WED: "Wednesday", THU: "Thursday", FRI: "Friday", SAT: "Saturday", SUN: "Sunday" }[
      code
    ] ?? "day"
  );
}
