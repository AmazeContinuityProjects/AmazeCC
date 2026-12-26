import { describe, expect, it } from "vitest";
import type { AddedCourse } from "../lib/ffcsTypes";
import { buildAttendanceDayCardsMap } from "../lib/attendanceTimetable";
import { registeredCoursesToAttendanceRows, withRegisteredCourseFallback } from "../lib/registeredCourses";

/**
 * A new semester has registered courses but no attendance rows yet. The course
 * list and the weekly timetable must come from the FFCS registered courses
 * until VTOP publishes attendance.
 */

const slotMap = {
  MON: {
    A1: { time: "8:00-8:50" },
    L1: { time: "10:00-10:50" },
    L2: { time: "10:50-11:40" },
  },
  TUE: { B1: { time: "8:00-8:50" } },
  WED: {},
  THU: {},
  FRI: {},
  SAT: {},
  SUN: {},
};

function course(overrides: Partial<AddedCourse>): AddedCourse {
  return {
    id: overrides.code ?? "id",
    code: "BCSE301",
    title: "Software Engineering",
    slots: ["A1"],
    faculty: "Prof A",
    venue: "",
    credits: "3",
    type: "",
    color: "bg-blue-600",
    ...overrides,
  };
}

const WINTER = "CH20262705";

describe("registeredCoursesToAttendanceRows", () => {
  it("splits a theory+lab course into a theory row and a lab row", () => {
    const rows = registeredCoursesToAttendanceRows([course({ slots: ["A1", "L1", "L2"] })], WINTER);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ courseCode: "BCSE301", courseType: "Embedded Theory", slotName: "A1" });
    expect(rows[1]).toMatchObject({ courseCode: "BCSE301 (L)", courseType: "Embedded Lab", slotName: "L1+L2" });
    expect(rows.every((row) => row.registeredOnly && row.totalClasses === 0)).toBe(true);
  });

  it("handles a winter row with no venue and no type", () => {
    const [row] = registeredCoursesToAttendanceRows([course({ venue: undefined as any, type: undefined as any })]);

    expect(row.slotVenue).toBe("");
    expect(row.courseType).toBe("Theory Only");
  });

  it("drops courses whose class id belongs to another semester", () => {
    const rows = registeredCoursesToAttendanceRows(
      [
        course({ code: "BCSE301", classId: "CH2026270501234" }),
        course({ code: "BMAT201", classId: "CH2026270109876" }),
        course({ code: "BHUM101" }),
      ],
      WINTER,
    );

    expect(rows.map((row) => row.courseCode)).toEqual(["BCSE301", "BHUM101"]);
  });

  it("skips courses with no code or no slots", () => {
    expect(registeredCoursesToAttendanceRows([course({ code: "" }), course({ slots: [] })])).toEqual([]);
  });
});

describe("withRegisteredCourseFallback", () => {
  const registered = [
    course({ slots: ["A1", "L1", "L2"] }),
    course({ code: "BMAT201", title: "Maths", slots: ["B1"] }),
  ];

  it("keeps attendance rows when there are any", () => {
    const attendance = [{ courseCode: "X", slotName: "A1" }];
    expect(withRegisteredCourseFallback(attendance, registered, WINTER)).toBe(attendance);
  });

  it("uses the registered courses when attendance is empty or absent", () => {
    expect(withRegisteredCourseFallback([], registered, WINTER)).toHaveLength(3);
    expect(withRegisteredCourseFallback(undefined, registered, WINTER)).toHaveLength(3);
  });

  it("returns no rows when there is no attendance and no registered course", () => {
    expect(withRegisteredCourseFallback([], [], WINTER)).toEqual([]);
  });

  it("fills the weekly day cards for a semester with no attendance", () => {
    const map = buildAttendanceDayCardsMap(withRegisteredCourseFallback([], registered, WINTER), slotMap, "SAT");

    expect(map.MON.map((c) => [c.courseCode, c.slotName, c.time])).toEqual([
      ["BCSE301", "A1", "8:00-8:50"],
      ["BCSE301 (L)", "L1+L2", "10:00-11:40"],
    ]);
    expect(map.TUE.map((c) => c.courseTitle)).toEqual(["Maths"]);
  });
});

describe("registered courses: planner placeholders", () => {
  it("drops a placeholder like '(T)' with slot NILL", async () => {
    const { registeredCoursesToAttendanceRows } = await import("../lib/registeredCourses");
    const rows = registeredCoursesToAttendanceRows([
      { code: "(T)", title: "(T)", slots: ["NILL"], faculty: "", credits: 0 } as any,
      { code: "BCSE202L", title: "Data Structures", slots: ["A1"], faculty: "X", credits: 3 } as any,
    ]);
    expect(rows.map((r) => r.courseCode)).toEqual(["BCSE202L"]);
  });
});
