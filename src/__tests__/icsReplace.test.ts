import { describe, expect, it } from "vitest";
import { buildCancelIcs, buildSemesterIcs } from "@/lib/ics";

const now = new Date(2026, 11, 7, 8, 0); // Mon 7 Dec 2026
const timetable = {
  MON: [{ courseCode: "CSE1001", courseTitle: "Programming", slotName: "A1", slotVenue: "SJT-101", time: "9:00-9:50" }],
  TUE: [{ courseCode: "MAT2002", courseTitle: "Maths", slotName: "B1", slotVenue: "SJT-202", time: "10:00-10:50" }],
};
const base = {
  timetable,
  days: [],
  include: { classes: true, exams: false, holidays: false },
  reminderMinutes: 0,
  until: new Date(2026, 11, 13),
  now,
};

describe("calendar export updates and removal", () => {
  it("lists every exported event with its UID and start", () => {
    const r = buildSemesterIcs(base);
    expect(r.events).toHaveLength(2);
    expect(r.events[0].uid).toMatch(/^amazecc-class-CSE1001-A1-20261207@/);
    expect(r.events[0].start).toBe("DTSTART;TZID=Asia/Kolkata:20261207T090000");
    expect(r.ics).not.toContain("SEQUENCE");
  });

  it("re-sends the same UIDs with a higher SEQUENCE and cancels dropped classes", () => {
    const first = buildSemesterIcs(base);
    const second = buildSemesterIcs({
      ...base,
      timetable: { MON: timetable.MON },
      sequence: 1,
      previous: first.events,
    });
    expect(second.ics).toContain(`UID:${first.events[0].uid}`);
    expect(second.ics).toContain("SEQUENCE:1");
    expect(second.cancelled).toBe(1);
    expect(second.ics).toContain(`UID:${first.events[1].uid}`);
    expect(second.ics).toContain("STATUS:CANCELLED");
    expect(second.ics).toContain("METHOD:PUBLISH");
  });

  it("builds a CANCEL file for every event of the last export", () => {
    const first = buildSemesterIcs(base);
    const ics = buildCancelIcs(first.events, 2, now);
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics.match(/STATUS:CANCELLED/g)).toHaveLength(2);
    expect(ics).toContain("SEQUENCE:2");
    expect(ics).toContain(first.events[1].start);
  });
});
