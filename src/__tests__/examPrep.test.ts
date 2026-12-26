import { describe, expect, it } from "vitest";
import { buildExamRows } from "@/lib/examSchedule";
import { examWeek, planStudyTasks, studyTaskId } from "@/lib/examPrep";

const schedule = {
  CAT2: [
    {
      courseCode: "BMAT201L",
      courseTitle: "Complex Variables",
      examDate: "02-Jan-2027",
      examTime: "09:30 AM - 11:00 AM",
      venue: "AB1-412",
      seatNo: "18",
    },
    {
      courseCode: "BCSE302L",
      courseTitle: "Database Systems",
      examDate: "04-Jan-2027",
      examTime: "02:00 PM - 03:30 PM",
      venue: "-",
    },
  ],
  FAT: [{ courseCode: "BMAT201L", courseTitle: "Complex Variables", examDate: "20-Apr-2027" }],
};

describe("exam week", () => {
  it("is off while the next paper is more than a week away", () => {
    const now = new Date(2026, 11, 20, 10);
    expect(examWeek(buildExamRows(schedule, now), now)).toBeNull();
  });

  it("turns on a week out, names the series and counts the days", () => {
    const now = new Date(2026, 11, 29, 10);
    const week = examWeek(buildExamRows(schedule, now), now)!;
    expect(week.series).toBe("CAT2");
    expect(week.daysToNext).toBe(4);
    expect(week.papers).toHaveLength(2);
    expect(week.done).toBe(0);
  });

  it("stays on across the gap day and counts papers done", () => {
    const now = new Date(2027, 0, 3, 10);
    const week = examWeek(buildExamRows(schedule, now), now)!;
    expect(week.next.raw.courseCode).toBe("BCSE302L");
    expect(week.done).toBe(1);
    expect(week.daysToNext).toBe(1);
  });
});

describe("study tasks", () => {
  it("plans one revision task per upcoming paper, due the evening before", () => {
    const now = new Date(2026, 11, 29, 10);
    const drafts = planStudyTasks(buildExamRows(schedule, now), [], now);
    expect(drafts.map((d) => d.title)).toEqual([
      "Revise Complex Variables for CAT2",
      "Revise Database Systems for CAT2",
      "Revise Complex Variables for FAT",
    ]);
    const first = drafts[0];
    expect(first.kind).toBe("study");
    expect(new Date(first.dueDate!).getDate()).toBe(1);
    expect(new Date(first.dueDate!).getHours()).toBe(20);
    expect(first.reminders).toHaveLength(2);
    expect(first.notes).toBe("Exam 09:30 AM - 11:00 AM · Venue AB1-412 · Seat 18");
    expect(drafts[1].notes).toBe("Exam 02:00 PM - 03:30 PM");
  });

  it("never plans a paper twice", () => {
    const now = new Date(2026, 11, 29, 10);
    const rows = buildExamRows(schedule, now);
    const drafts = planStudyTasks(rows, [{ id: studyTaskId(rows[0]) }], now);
    expect(drafts).toHaveLength(2);
    expect(drafts.map((d) => d.id)).not.toContain(studyTaskId(rows[0]));
  });

  it("skips reminders already past and today's paper", () => {
    const now = new Date(2027, 0, 2, 19);
    const drafts = planStudyTasks(buildExamRows(schedule, now), [], now);
    expect(drafts.some((d) => d.title.includes("Complex Variables for CAT2"))).toBe(false);
    const db = drafts.find((d) => d.title.includes("Database"))!;
    expect(db.reminders).toHaveLength(1);
  });
});
