import type { ExportedEvent } from "./ics";

/**
 * What the last "Add to calendar" put in the student's calendar, so the next
 * one can update it in place or remove it (user: "add way to remove old one or
 * replace it"). Kept on this device only.
 */
export interface CalendarExportRecord {
  at: string;
  sequence: number;
  events: ExportedEvent[];
}

const KEY = "amazecc-calendar-export";

export function readCalendarExport(): CalendarExportRecord | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && Array.isArray(raw.events) && typeof raw.sequence === "number" && typeof raw.at === "string") {
      return {
        at: raw.at,
        sequence: raw.sequence,
        events: raw.events.filter(
          (e: unknown): e is ExportedEvent =>
            !!e && typeof (e as ExportedEvent).uid === "string" && typeof (e as ExportedEvent).start === "string",
        ),
      };
    }
  } catch {}
  return null;
}

export function saveCalendarExport(record: CalendarExportRecord): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {}
}

export function clearCalendarExport(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
