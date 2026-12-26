import { describe, expect, it } from "vitest";
import { facultyNowLabel, facultyNowStatus } from "@/lib/facultyNow";

const day = [
  { start: 8 * 60, end: 8 * 60 + 50, venue: "AB1-614" },
  { start: 8 * 60 + 55, end: 9 * 60 + 45, venue: "AB1-614" },
  { start: 14 * 60, end: 14 * 60 + 50, venue: "AB3-211" },
];

describe("facultyNowStatus", () => {
  it("joins back-to-back classes into one stretch", () => {
    const s = facultyNowStatus(day, 8 * 60 + 10);
    expect(facultyNowLabel(s)).toBe("In class till 9:45 · AB1-614");
  });
  it("says when the next class is while free", () => {
    expect(facultyNowLabel(facultyNowStatus(day, 11 * 60))).toBe("Free now · next class 2:00 · AB3-211");
  });
  it("is done after the last class", () => {
    expect(facultyNowLabel(facultyNowStatus(day, 16 * 60))).toBe("Done for today");
  });
  it("handles a day with no classes", () => {
    expect(facultyNowLabel(facultyNowStatus([], 10 * 60))).toBe("No classes today");
  });
  it("leaves out an unknown room", () => {
    expect(facultyNowLabel(facultyNowStatus([{ start: 600, end: 650, venue: "TBA" }], 610))).toBe(
      "In class till 10:50",
    );
  });
});
