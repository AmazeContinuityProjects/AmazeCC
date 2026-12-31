/**
 * Where a faculty is right now, from their classes today.
 *
 * Students look a professor up to find them, so the useful line is "in class
 * till 11:30 · AB3-211" or "free till 2:00", not the weekly grid.
 */
export interface DayClass {
  /** Minutes after midnight. */
  start: number;
  end: number;
  venue?: string;
}

export type FacultyNow =
  | { kind: "in-class"; until: number; venue?: string }
  | { kind: "free"; nextAt: number; venue?: string }
  | { kind: "done" }
  | { kind: "none" };

export function facultyNowStatus(classes: DayClass[], nowMinutes: number): FacultyNow {
  if (classes.length === 0) return { kind: "none" };
  const sorted = [...classes].sort((a, b) => a.start - b.start);
  const current = sorted.find((c) => c.start <= nowMinutes && nowMinutes < c.end);
  if (current) {
    // Back-to-back classes (10 min or less apart) read as one stretch.
    let until = current.end;
    let venue = current.venue;
    for (const c of sorted) {
      if (c.start > until + 10) break;
      if (c.start >= current.start && c.end > until) {
        until = c.end;
        venue = c.venue ?? venue;
      }
    }
    return { kind: "in-class", until, venue: current.venue ?? venue };
  }
  const next = sorted.find((c) => c.start > nowMinutes);
  if (next) return { kind: "free", nextAt: next.start, venue: next.venue };
  return { kind: "done" };
}

/** 13:30 -> "1:30". */
export function clock12(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}`;
}

/** The line shown under the name; null when there is nothing worth saying. */
export function facultyNowLabel(status: FacultyNow): string | null {
  const room = (v?: string) => (v && v !== "TBA" ? ` · ${v}` : "");
  switch (status.kind) {
    case "in-class":
      return `In class till ${clock12(status.until)}${room(status.venue)}`;
    case "free":
      return `Free now · next class ${clock12(status.nextAt)}${room(status.venue)}`;
    case "done":
      return "Done for today";
    case "none":
      return "No classes today";
  }
}
