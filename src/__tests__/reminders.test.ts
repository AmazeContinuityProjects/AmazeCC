import { describe, expect, it } from "vitest";
import { holidaysFromCalendar, planReminders, RENEW_TAG } from "../lib/reminders";

const NOW = new Date(2026, 10, 24, 10, 0); // Tue 24 Nov 2026, 10:00

describe("planReminders", () => {
  const timetable = {
    TUE: [
      { courseTitle: "Database Systems", slotVenue: "AB3-204", time: "8:00-8:50" }, // already past
      { courseTitle: "Computer Networks", slotVenue: "AB3-104", time: "2:00-2:50" },
    ],
    WED: [{ courseTitle: "Web Programming", slotVenue: "AB1-614", time: "9:50-11:30" }],
  };

  it("reminds 10 minutes before each upcoming class, skipping past ones", () => {
    const plan = planReminders({ timetable, now: NOW, days: 2 });
    expect(plan.map((p) => p.title)).toEqual(["Computer Networks in 10 min", "Web Programming in 10 min"]);
    expect(plan[0].at).toEqual(new Date(2026, 10, 24, 13, 50));
    expect(plan[0].body).toContain("AB3-104");
  });

  it("uses the chosen lead time", () => {
    const plan = planReminders({ timetable, now: NOW, days: 1, leadMinutes: 30 });
    expect(plan[0].title).toBe("Computer Networks in 30 min");
    expect(plan[0].at).toEqual(new Date(2026, 10, 24, 13, 30));
  });

  it("plans nothing inside quiet hours, also across midnight", () => {
    const early = { WED: [{ courseTitle: "Web Programming", slotVenue: "AB1-614", time: "8:00-8:50" }] };
    const at = (start: string, end: string) =>
      planReminders({ timetable: early, now: NOW, days: 2, quiet: { start, end } });
    expect(at("22:00", "07:00")).toHaveLength(1);
    expect(at("22:00", "08:00")).toHaveLength(0);
  });

  it("adds task reminders, and says when the plan is about to run out", () => {
    const tasks = [
      { taskId: "a", taskTitle: "Lab record", triggerTime: +new Date(2026, 10, 25, 9, 0), kind: "due_lead" as const },
      { taskId: "b", taskTitle: "Too far", triggerTime: +new Date(2027, 1, 1), kind: "due_lead" as const },
    ];
    const plan = planReminders({ timetable, tasks, now: NOW });
    expect(plan.filter((p) => p.tag.startsWith("task-")).map((p) => p.title)).toEqual(["Lab record"]);
    const last = plan[plan.length - 1];
    expect([last.tag, last.at]).toEqual([RENEW_TAG, new Date(2026, 11, 7, 18, 0)]);
    // Nothing to renew once classes end, or without any.
    const ending = planReminders({ timetable, now: NOW, lastClassDay: new Date(2026, 11, 1) });
    expect(ending.some((p) => p.tag === RENEW_TAG)).toBe(false);
    expect(planReminders({ timetable: {}, tasks, now: NOW }).some((p) => p.tag === RENEW_TAG)).toBe(false);
  });

  it("skips holidays", () => {
    const noClassDays = holidaysFromCalendar([
      { month: "NOVEMBER 2026", days: [{ date: 25, events: [{ type: "Holiday" }] }] },
    ]);
    const plan = planReminders({ timetable, now: NOW, days: 2, noClassDays });
    expect(plan.map((p) => p.title)).toEqual(["Computer Networks in 10 min"]);
  });

  it("adds the evening before and an hour before each exam, with venue and seat", () => {
    const plan = planReminders({
      timetable: {},
      now: NOW,
      exams: {
        FAT: [
          {
            courseTitle: "Complex Variables",
            examDate: "27-Nov-2026",
            examTime: "09:30 AM - 12:30 PM",
            venue: "AB3-402",
            seatNo: "18",
          },
        ],
      },
    });
    expect(plan.map((p) => p.title)).toEqual(["Tomorrow: FAT Complex Variables", "FAT in 1 hour: Complex Variables"]);
    expect(plan[0].at).toEqual(new Date(2026, 10, 26, 19, 0));
    expect(plan[1].at).toEqual(new Date(2026, 10, 27, 8, 30));
    expect(plan[1].body).toContain("Seat 18");
  });
});

describe("reminder encryption", () => {
  it("round-trips and never contains the plain text", async () => {
    const { encryptReminder, decryptReminder } = await import("../lib/reminderCrypto");
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const content = { title: "Computer Networks in 10 min", body: "2:00–2:50 · AB3-104", url: "/", tag: "t" };
    const c = await encryptReminder(key, content);
    expect(c).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(c).not.toContain("Networks");
    expect(await decryptReminder(key, c)).toEqual(content);
  });
});
