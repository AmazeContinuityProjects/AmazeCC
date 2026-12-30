import { describe, expect, it } from "vitest";
import { getBiometricSlots, getBiometricSubject, parseSlotTime } from "../lib/biometricSubject";
import type { attendanceItem } from "../types/data/attendance";
import type { CalendarResult } from "../types/data/semTT";

function course(overrides: Partial<attendanceItem>): attendanceItem {
  return {
    slNo: "1",
    courseCode: "CSE1001",
    courseTitle: "Data Structures",
    courseType: "Theory",
    slotName: "D1",
    faculty: "Example Faculty",
    registrationDate: null,
    attendanceDate: null,
    attendedClasses: 0,
    totalClasses: 0,
    attendancePercentage: "0",
    viewLink: null,
    slotVenue: "AB1-209",
    ...overrides,
  };
}

// 18-Dec-2025 is a Thursday. config.json's THU D1 slot runs 8:00-8:50.
const calendar: CalendarResult[] = [
  {
    month: "December",
    year: 2025,
    summary: { total: 31, working: 1, holiday: 0, other: 0 },
    days: [
      {
        date: 18,
        weekday: "Thursday",
        type: "working",
        events: [],
      },
    ],
  },
];

describe("parseSlotTime", () => {
  it("treats hours before 8 as afternoon and later hours as written", () => {
    expect(parseSlotTime("8:00")).toBe(8 * 60);
    expect(parseSlotTime("8:50")).toBe(8 * 60 + 50);
    expect(parseSlotTime("2:00")).toBe(14 * 60);
    expect(parseSlotTime("7:25")).toBe(19 * 60 + 25);
  });
});

describe("getBiometricSlots", () => {
  it("returns the weekday slot map for a teaching day", () => {
    const slots = getBiometricSlots("18-Dec-2025", calendar);
    expect(slots?.D1?.time).toBe("8:00-8:50");
  });

  it("returns undefined for holidays", () => {
    const holiday: CalendarResult[] = [
      {
        ...calendar[0],
        days: [
          {
            date: 18,
            weekday: "Thursday",
            type: "holiday",
            events: [{ type: "Holiday", text: "Holiday", category: "Holiday" }],
          },
        ],
      },
    ];
    expect(getBiometricSlots("18-Dec-2025", holiday)).toBeUndefined();
  });

  it("uses a named Day Order when the calendar carries one", () => {
    const dayOrder: CalendarResult[] = [
      {
        ...calendar[0],
        days: [
          {
            date: 18,
            weekday: "Thursday",
            type: "working",
            events: [{ type: "Instructional Day", text: "Saturday Day Order", category: "Instructional Day" }],
          },
        ],
      },
    ];
    const slots = getBiometricSlots("18-Dec-2025", dayOrder);
    expect(slots).toBeDefined();
    expect(slots?.X11?.time).toBeDefined();
  });

  it("ignores non-matching or impossible dates", () => {
    expect(getBiometricSlots("2025-12-18", calendar)).toBeUndefined();
    expect(getBiometricSlots("31-Feb-2025", calendar)).toBeUndefined();
  });
});

describe("getBiometricSubject", () => {
  it("matches a punch to the single course in that venue and slot window", () => {
    const slots = getBiometricSlots("18-Dec-2025", calendar);
    const subject = getBiometricSubject(
      { venue: "AB1-209", time: "18-Dec-2025 08:08:04", status: "Posted" },
      [course({}), course({ courseTitle: "Other", slotName: "B1", slotVenue: "AB2-101" })],
      slots,
    );
    expect(subject).toBe("Data Structures");
  });

  it("matches combined slot names split by +", () => {
    const slots = getBiometricSlots("18-Dec-2025", calendar);
    const subject = getBiometricSubject(
      { venue: "AB1-209", time: "18-Dec-2025 08:08:04", status: "Posted" },
      [course({ slotName: "D1+D2" })],
      slots,
    );
    expect(subject).toBe("Data Structures");
  });

  it("returns undefined on venue mismatch, time outside slot, or multiple matches", () => {
    const slots = getBiometricSlots("18-Dec-2025", calendar);
    expect(
      getBiometricSubject({ venue: "AB9-999", time: "18-Dec-2025 08:08:04", status: "Posted" }, [course({})], slots),
    ).toBeUndefined();
    expect(
      getBiometricSubject({ venue: "AB1-209", time: "18-Dec-2025 10:08:04", status: "Posted" }, [course({})], slots),
    ).toBeUndefined();
    expect(
      getBiometricSubject(
        { venue: "AB1-209", time: "18-Dec-2025 08:08:04", status: "Posted" },
        [course({}), course({ courseTitle: "Second" })],
        slots,
      ),
    ).toBeUndefined();
  });

  it("handles venues with extra whitespace and casing", () => {
    const slots = getBiometricSlots("18-Dec-2025", calendar);
    const subject = getBiometricSubject(
      { venue: " ab1 - 209 ", time: "18-Dec-2025 08:08:04", status: "Posted" },
      [course({ slotVenue: "AB1-209" })],
      slots,
    );
    expect(subject).toBe("Data Structures");
  });
});
