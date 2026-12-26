/**
 * The home page's week strip.
 *
 * Seven circles, one per day, each carrying three facts: which day it is, what
 * the date is, and what kind of day it is. The first two are text. The third
 * used to be a pill that spelled it out — `Exam`, `Off`, `MON`, `3 cls`, `Free`
 * — and that is the reason this module exists.
 *
 * ## Why a tint and not a word
 *
 * The word was competing with the date for the same ~10px band of a cell that is
 * barely 46px wide, and it lost: at eight-and-a-half pixels a five-character
 * pill is a smudge. Worse, the five words were five unrelated visual weights —
 * `Exam` was solid red on white, `Off` was a pale amber ghost, `3 cls` was
 * unboxed grey — so the strip read as a set of arbitrary badges rather than as
 * one encoding. A fill makes all five states the same shape, so the eye
 * compares colours instead of strings.
 *
 * Traffic-light colours (team review, 2026-11-28: a red holiday read as
 * danger and made people panic): exam is red (urgent), holiday is green (no
 * college, good news), classes are the calm default. `MonthGrid` uses the
 * same colours, so the strip and the month grid it links to agree.
 *
 * Nothing is lost in the swap. The word moves to `title` and `aria-label`, and
 * the sub-header under the strip already narrates the selected day in full
 * ("1 exam scheduled", "4 sessions scheduled"), so the tint is a way in and
 * never the only way to find out.
 */

/**
 * The subset of a `weekDays` entry the strip actually reads.
 *
 * Declared structurally rather than imported so this module stays a pure leaf
 * that can be tested without pulling in the home page's data graph.
 */
export interface WeekStripDay {
  /** `MON` … `SUN`. */
  dayCode: string;
  /** The same published day kind used by the academic month calendar. */
  dayType?: "instructional" | "semiholiday" | "nonInstructional" | "holiday" | "other";
  dayNumber: number;
  fullDate: Date;
  isToday: boolean;
  hasExam: boolean;
  holidayInfo: string | null;
  /** The day the academic calendar reorders classes onto, e.g. `MON`. */
  detectedDayOrder: string | null;
  /** The academic calendar explicitly marks this date as instructional. */
  isInstructional?: boolean;
}

/**
 * The mutually exclusive day kinds a circle can be.
 *
 * "Free" and "N classes" are deliberately *not* kinds. They are the same kind
 * of day — a teaching day with nothing special about it — differing only in
 * how much is on it, and a seven-day strip that gives them separate colours
 * would spend a fifth of its palette saying nothing.
 */
export type WeekStripFlavour =
  "exam" | "holiday" | "reordered" | "instructional" | "nonInstructional" | "unspecified" | "teaching";

/**
 * Precedence, in one place, because it is the one thing that must not drift.
 *
 * A reordered day already clears `holidayInfo` upstream (reordering a working
 * day sets it instructional), so `reordered` is only reached on days that are
 * genuinely teaching. An exam on a holiday is an exam day: the exam is what
 * you have to act on, and the sub-header will say the holiday's name.
 */
export function weekStripFlavour(day: WeekStripDay): WeekStripFlavour {
  if (day.hasExam) return "exam";
  if (day.dayType === "holiday") return "holiday";
  if (day.dayType === "nonInstructional") return "nonInstructional";
  if (day.dayType === "other") return "unspecified";
  if (day.dayType === "instructional" || day.dayType === "semiholiday") return "instructional";
  if (day.holidayInfo) return "holiday";
  if (day.detectedDayOrder) return "reordered";
  if (day.dayCode === "SAT" && day.isInstructional) return "instructional";
  if (day.dayCode === "SAT") return "nonInstructional";
  return "teaching";
}

export interface WeekStripTint {
  /** The circle's own background, at rest. */
  fill: string;
  /** The date number. Carries the tint so the day reads at a glance. */
  ink: string;
  /**
   * The hairline around the circle.
   *
   * This exists because the strip has no plate behind it any more. The circles
   * used to sit on a `bg-surface-secondary` card, which gave every one of them an edge
   * for free; on the bare page an untinted circle is a white disc on a near
   * white background and simply is not there. Tinting the edge as well as the
   * fill keeps a circle reading as one object rather than a coloured blob with
   * a mismatched grey ring around it.
   */
  edge: string;
}

/**
 * One fill, one ink, one edge, per kind.
 *
 * The fills are `/10` — a wash, not a paint. The strip sits directly on the
 * page next to the exam card, and a fully saturated circle would out-shout the
 * thing the strip exists to warn you about. `MonthGrid` uses the same opacities
 * for the same reason.
 */
export const WEEK_STRIP_TINT: Record<WeekStripFlavour, WeekStripTint> = {
  // Brand: status fills, ink text, and a status-coloured edge so the kind is
  // readable before the title is (the title still carries the word).
  exam: {
    fill: "bg-danger-surface",
    ink: "text-danger-foreground",
    edge: "border-danger",
  },
  holiday: {
    fill: "bg-success-surface",
    ink: "text-success-foreground",
    edge: "border-success",
  },
  reordered: {
    fill: "bg-secondary",
    ink: "text-secondary-foreground",
    edge: "border-primary",
  },
  instructional: {
    fill: "cal-day-teaching",
    ink: "text-text-primary",
    edge: "border-border-ink",
  },
  nonInstructional: {
    fill: "bg-surface-secondary",
    ink: "text-text-muted",
    edge: "border-border-muted",
  },
  unspecified: {
    fill: "bg-background",
    ink: "text-text-muted",
    edge: "border-border-muted",
  },
  // No hue. A teaching day is the default state and must recede — it is a
  // white disc with a hairline, and it is the one circle in a normal week that
  // you can look straight past.
  teaching: {
    fill: "bg-surface",
    ink: "text-text-primary",
    edge: "border-border-muted",
  },
};

export const WEEK_STRIP_LABEL: Record<Exclude<WeekStripFlavour, "teaching">, string> = {
  exam: "Exam day",
  holiday: "Academic holiday",
  reordered: "Reordered timetable",
  instructional: "Instructional day",
  nonInstructional: "No classes scheduled",
  unspecified: "Not in the academic calendar",
};

/**
 * Today, not selected: a thin emerald ring plus green ink.
 *
 * Two signals, not one, because a ring is the same shape as the selection ring
 * and the two are frequently on the same circle — land on the page and today is
 * both.
 */
export const TODAY_RING = "ring-2 ring-inset ring-primary";
export const TODAY_INK = "text-hero";
/**
 * Selection outranks every tint: a solid ink tile with paper text and a hard
 * shadow. (Ochre was tried and clashed with the exam-day tint: an exam Monday
 * and a selected Friday read as the same state.)
 */
export const SELECTED_RING =
  "!bg-text-primary !text-background !border-border-ink shadow-brutal-sm [&_span]:!text-background";

/** `en-GB` because the month grid's tooltips already say "Sept", not "Sep". */
function formatWhen(date: Date): string {
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/**
 * The circle's full description, for `title` and `aria-label`.
 *
 * This is where the pill's text went. The session count is threaded in rather
 * than read from the day so the caller keeps owning `timetableMap` — and so
 * that dropping the count off the face of the circle did not quietly drop it
 * out of the app.
 */
export function weekStripTitle(day: WeekStripDay, classCount = 0): string {
  const flavour = weekStripFlavour(day);
  const what =
    flavour === "reordered"
      ? `${WEEK_STRIP_LABEL.reordered} (${day.detectedDayOrder})`
      : flavour === "instructional"
        ? day.dayType === "semiholiday"
          ? `Shortened day${classCount > 0 ? ` · ${classCount} ${classCount === 1 ? "class" : "classes"}` : ""}`
          : classCount > 0
            ? `${classCount} ${classCount === 1 ? "class" : "classes"}`
            : "No classes"
        : flavour === "teaching"
          ? classCount > 0
            ? `${classCount} ${classCount === 1 ? "session" : "sessions"}`
            : "No classes"
          : flavour === "nonInstructional"
            ? "No classes scheduled"
            : flavour === "unspecified"
              ? "Not listed in the academic calendar"
              : WEEK_STRIP_LABEL[flavour];
  return `${formatWhen(day.fullDate)} · ${what}`;
}

/** The extra clause a circle needs on top of its title: how many exams. */
export function weekStripExamNote(examCount: number): string {
  if (examCount <= 0) return "";
  return `, ${examCount} ${examCount === 1 ? "exam" : "exams"}`;
}
