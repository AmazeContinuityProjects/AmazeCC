import { describe, expect, it } from "vitest";
import { moodleDue, moodleName } from "@/lib/moodleDue";
import { assignmentReminders, dueWork, loanReminders } from "@/lib/reminderExtras";
import { planReminders } from "@/lib/reminders";
import { daysUntil, dueWords } from "@/components/custom/libraries/BorrowedBooks";

describe("Moodle due dates", () => {
  it("reads Moodle's own way of writing dates", () => {
    expect(moodleDue({ due: "Friday, 26 December 2026, 11:59 PM" })).toEqual(new Date(2026, 11, 26, 23, 59));
    expect(moodleDue({ due: "5 Jan 2027, 12:00 AM" })).toEqual(new Date(2027, 0, 5, 0, 0));
    expect(moodleDue({ due: "", day: "7", month: "1", year: "2027" })).toEqual(new Date(2027, 0, 7, 23, 59));
    expect(moodleDue({ due: "soon" })).toBeNull();
    expect(moodleName("BCSE203E/Web Programming/DA 1")).toEqual({ title: "DA 1", course: "Web Programming" });
  });
});

describe("reminders for assignments and books", () => {
  const work = { name: "BCSE203E/Web Programming/DA 1", due: "26 December 2026, 11:59 PM", url: "m/1" };

  it("reminds the evening before and two hours before, not for finished work or tasks", () => {
    expect(assignmentReminders([work]).map((r) => [r.title, r.at])).toEqual([
      ["DA 1 is due tomorrow", new Date(2026, 11, 25, 18, 0)],
      ["DA 1 is due in 2 hours", new Date(2026, 11, 26, 21, 59)],
    ]);
    expect(assignmentReminders([{ ...work, done: true }])).toEqual([]);
    expect(assignmentReminders([work], [{ moodleUrl: "m/1" }])).toEqual([]);
    expect(assignmentReminders(null)).toEqual([]);
  });

  it("puts books due on the same day in one reminder", () => {
    const one = loanReminders([{ title: "Clean Code", due: "2027-01-05" }]);
    expect(one.map((r) => [r.title, r.at])).toEqual([
      ["Return Clean Code tomorrow", new Date(2027, 0, 4, 18, 0)],
      ["Return Clean Code today", new Date(2027, 0, 5, 9, 0)],
    ]);
    const two = loanReminders([
      { title: "A", due: "2027-01-05" },
      { title: "B", due: "2027-01-05" },
      { title: "Unreadable", due: "" },
    ]);
    expect(two[0]).toMatchObject({ title: "Return 2 library books tomorrow", body: "A, B" });
    expect(two).toHaveLength(2);
  });
});

describe("morning summary", () => {
  const timetable = {
    FRI: [
      { courseTitle: "Networks", slotVenue: "AB3-104", time: "2:00-2:50" },
      { courseTitle: "Databases", slotVenue: "AB3-204", time: "8:00-8:50" },
    ],
  };
  const now = new Date(2026, 11, 24, 20, 0); // Thursday evening

  it("names the first class and the rest, only when switched on", () => {
    const [first] = planReminders({ timetable, now, days: 2, morningHour: 7 });
    expect(first).toMatchObject({
      at: new Date(2026, 11, 25, 7, 0),
      title: "Today: 2 classes",
      body: "First: Databases at 8:00, AB3-204. Then Networks",
    });
    expect(planReminders({ timetable, now, days: 2 }).some((r) => r.tag.startsWith("morning"))).toBe(false);
  });

  it("waits for quiet hours to end, and works with class reminders off", () => {
    const quiet = { start: "22:00", end: "07:30" };
    const plan = planReminders({ timetable, now, days: 2, morningHour: 6, quiet, classes: false });
    expect(plan.map((r) => r.at)).toEqual([new Date(2026, 11, 25, 7, 30)]);
    // The first class has begun by then, and nothing is due: no notice.
    const late = { start: "22:00", end: "08:30" };
    expect(planReminders({ timetable, now, days: 2, morningHour: 6, quiet: late, classes: false })).toEqual([]);
  });

  it("lists work due that day, also on a day without classes", () => {
    const moodle = [{ name: "X/Maths/DA 2", due: "26 December 2026, 11:59 PM" }];
    const tasks = [
      { title: "Lab record", dueDate: new Date(2026, 11, 26, 17, 0).toISOString(), status: "pending" },
      { title: "Finished", dueDate: new Date(2026, 11, 26, 17, 0).toISOString(), status: "done" },
    ];
    const plan = planReminders({ timetable: {}, now, days: 3, morningHour: 7, dueWork: dueWork(moodle, tasks) });
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ title: "Today: 2 due", body: "Due today: DA 2, Lab record" });
  });

  it("stays quiet on exam days", () => {
    const exams = { CAT: [{ courseTitle: "Maths", examDate: "25-Dec-2026", examTime: "10:00 AM" }] };
    const plan = planReminders({ timetable, exams, now, days: 2, morningHour: 7 });
    expect(plan.some((r) => r.tag.startsWith("morning"))).toBe(false);
  });
});

it("says how long a book can still be kept", () => {
  const now = new Date(2026, 11, 30, 22, 0);
  expect(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-09", ""].map((d) => dueWords(daysUntil(d, now)))).toEqual([
    "1 day late",
    "Due today",
    "Due tomorrow",
    "10 days left",
    "",
  ]);
});
