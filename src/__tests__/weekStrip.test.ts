import { describe, expect, it } from "vitest";
import {
  SELECTED_RING,
  TODAY_INK,
  TODAY_RING,
  WEEK_STRIP_TINT,
  weekStripExamNote,
  weekStripFlavour,
  weekStripTitle,
  type WeekStripDay,
} from "../lib/weekStrip";

/**
 * The week strip's day-type encoding.
 *
 * The strip stopped printing what kind of day it is and started colouring it,
 * which moves the definition of "exam day" out of a ternary chain in a JSX
 * attribute and into a table — and a table is only an improvement if the
 * precedence is pinned. So these are the load-bearing assertions:
 *
 *  - the four kinds stay mutually exclusive and totally ordered, so no day can
 *    quietly grow a second fill;
 *  - the colour an exam and a holiday get is *not* the obvious one. Red is
 *    reserved for a lost teaching day across the app, and this test is what
 *    stops someone "fixing" amber back to red;
 *  - the words the fill replaced survive in the title, count included, because
 *    a tint you can only read on a 40px circle is not an accessible encoding.
 */

function day(over: Partial<WeekStripDay> = {}): WeekStripDay {
  return {
    dayCode: "TUE",
    dayNumber: 29,
    fullDate: new Date(2026, 8, 29),
    isToday: false,
    hasExam: false,
    holidayInfo: null,
    detectedDayOrder: null,
    ...over,
  };
}

describe("weekStripFlavour", () => {
  it("reads a plain teaching day as teaching", () => {
    expect(weekStripFlavour(day())).toBe("teaching");
  });

  it("reads an exam day as exam, holiday as holiday, a reorder as reordered", () => {
    expect(weekStripFlavour(day({ hasExam: true }))).toBe("exam");
    expect(weekStripFlavour(day({ holidayInfo: "Pongal holiday" }))).toBe("holiday");
    expect(weekStripFlavour(day({ detectedDayOrder: "MON" }))).toBe("reordered");
  });

  it("lets an exam outrank a holiday on the same day", () => {
    // The exam is the thing you have to act on. `today` land on a holiday is
    // rare and the sub-header still names the holiday, but two tints cannot be
    // drawn on one 40px circle and the exam is the one worth amber.
    expect(weekStripFlavour(day({ hasExam: true, holidayInfo: "Holiday" }))).toBe("exam");
  });

  it("lets a holiday outrank a reorder", () => {
    expect(weekStripFlavour(day({ holidayInfo: "Vacation", detectedDayOrder: "FRI" }))).toBe("holiday");
  });
});

describe("WEEK_STRIP_TINT", () => {
  it("covers every flavour, so a lookup can never return undefined", () => {
    expect(Object.keys(WEEK_STRIP_TINT).sort()).toEqual(["exam", "holiday", "instructional", "nonInstructional", "reordered", "teaching", "unspecified"]);
  });

  it("paints an exam red and a holiday green", () => {
    // Traffic-light order (team review 2026-11-28): an exam is the urgent
    // day, a holiday is good news. MonthGrid uses the same colours.
    expect(WEEK_STRIP_TINT.exam.fill).toContain("danger");
    expect(WEEK_STRIP_TINT.holiday.fill).toContain("success");
    expect(WEEK_STRIP_TINT.exam.fill).not.toContain("warning");
    expect(WEEK_STRIP_TINT.holiday.fill).not.toContain("danger");
  });

  it("provides a fill, ink and edge for each kind", () => {
    for (const tint of Object.values(WEEK_STRIP_TINT)) {
      expect(tint.fill).toBeTruthy();
      expect(tint.ink).toBeTruthy();
      expect(tint.edge).toBeTruthy();
    }
  });

  it("leaves a teaching day without a hue, so it can be looked straight past", () => {
    // The circles have no plate behind them any more, so a teaching day cannot
    // be "no background" — it has to be a visible white disc. What it must not
    // have is a colour, or every ordinary week fills the strip with hue and the
    // three days that matter stop standing out.
    const teaching = WEEK_STRIP_TINT.teaching;
    expect(teaching.fill).toContain("bg-surface");
    expect(teaching.ink).not.toMatch(/warning|danger|secondary|primary-|hero/);
    expect(teaching.edge).not.toMatch(/warning|danger|primary/);
  });

  it("tints each edge to match its fill, so a circle reads as one object", () => {
    expect(WEEK_STRIP_TINT.exam.edge).toContain("danger");
    expect(WEEK_STRIP_TINT.holiday.edge).toContain("success");
    expect(WEEK_STRIP_TINT.reordered.edge).toContain("primary");
  });
});

describe("weekStripTitle", () => {
  it("names the day and its kind", () => {
    expect(weekStripTitle(day({ hasExam: true }))).toBe("Tue 29 Sept · Exam day");
    expect(weekStripTitle(day({ holidayInfo: "Pongal" }))).toBe("Tue 29 Sept · Academic holiday");
  });

  it("keeps the session count that used to live in the pill", () => {
    expect(weekStripTitle(day(), 4)).toBe("Tue 29 Sept · 4 sessions");
    expect(weekStripTitle(day(), 1)).toBe("Tue 29 Sept · 1 session");
    expect(weekStripTitle(day(), 0)).toBe("Tue 29 Sept · No classes");
  });

  it("names which day the timetable was reordered onto", () => {
    expect(weekStripTitle(day({ detectedDayOrder: "FRI" }))).toBe("Tue 29 Sept · Reordered timetable (FRI)");
  });
});

describe("weekStripExamNote", () => {
  it("stays quiet on a day with no exam, and pluralises correctly", () => {
    expect(weekStripExamNote(0)).toBe("");
    expect(weekStripExamNote(1)).toBe(", 1 exam");
    expect(weekStripExamNote(3)).toBe(", 3 exams");
  });
});

describe("state rings", () => {
  it("marks selection deeper than today so one circle can be both", () => {
    // Land on the page and today is selected *and* today. If both used the
    // same ring there would be no way to see which half of "selected" is
    // showing, so selection is two rings and an extra ring's worth of weight.
    // Brand: selection is a solid ochre fill with a hard shadow; today is a
    // ring. A day that is both shows both, so neither hides the other.
    expect(SELECTED_RING).toContain("bg-text-primary");
    expect(SELECTED_RING).toContain("shadow-brutal-sm");
    expect(TODAY_RING).toContain("ring-2");
    expect(TODAY_RING).not.toContain("bg-");
  });

  it("gives today the hero ink", () => {
    expect(TODAY_INK).toContain("text-hero");
  });
});
