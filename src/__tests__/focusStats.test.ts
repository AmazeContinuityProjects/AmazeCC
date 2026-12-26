import { describe, expect, it } from "vitest";
import { focusByCourse, formatMinutes } from "@/lib/focusStats";

const now = new Date(2026, 11, 19, 12);
const s = (taskId: string | null, daysAgo: number, roundsDone: number, focusMin = 25) => ({
  id: `${taskId}-${daysAgo}`,
  taskId,
  startedAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
  focusMin,
  breakMin: 5,
  roundsPlanned: 4,
  roundsDone,
  done: true,
});
const tasks = [
  { id: "t1", courseCode: "BCSE302L", courseTitleSnapshot: "Database Systems" },
  { id: "t2", courseCode: "BMAT201L", courseTitleSnapshot: "Complex Variables" },
  { id: "t3", courseCode: "BCSE302L" },
];

describe("focus by course", () => {
  it("sums finished rounds per course over the last week", () => {
    const r = focusByCourse([s("t1", 1, 2), s("t3", 2, 1), s("t2", 3, 1), s(null, 1, 2), s("t1", 9, 4)], tasks, now);
    expect(r.total).toBe(150);
    expect(r.courses.map((c) => [c.label, c.minutes])).toEqual([
      ["Database Systems", 75],
      ["Complex Variables", 25],
      ["Other focus", 50],
    ]);
  });

  it("formats minutes", () => {
    expect(formatMinutes(40)).toBe("40 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(95)).toBe("1 h 35 min");
  });
});
