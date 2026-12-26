import { describe, expect, it } from "vitest";
import demo from "../data/demoData.json";
import { parseDemoDate, rebaseDemoDates, shiftDemoDate } from "../lib/demoDates";

const NOW = new Date("2026-11-22T06:00:00Z"); // Sunday 22 Nov 2026, IST
const today = parseDemoDate("22-11-2026")!;

describe("shiftDemoDate", () => {
  it("keeps each format and time suffix", () => {
    expect(shiftDemoDate("07-12-2025", 7)).toBe("14-12-2025");
    expect(shiftDemoDate("08-11-2025 09:09", 28)).toBe("06-12-2025 09:09");
    expect(shiftDemoDate("15-Dec-2025", 21)).toBe("05-Jan-2026");
    expect(shiftDemoDate("18-DEC-2025 09:00", 7)).toBe("25-DEC-2025 09:00");
    expect(shiftDemoDate("Instructional Day", 7)).toBe("Instructional Day");
  });
});

describe("rebaseDemoDates", () => {
  const out = rebaseDemoDates(structuredClone(demo) as any, NOW);
  const out_ = out;

  it("puts each exam series on the calendar's own exam days", () => {
    const calDays = (re: RegExp) => {
      const out: number[] = [];
      const names = [
        "JANUARY",
        "FEBRUARY",
        "MARCH",
        "APRIL",
        "MAY",
        "JUNE",
        "JULY",
        "AUGUST",
        "SEPTEMBER",
        "OCTOBER",
        "NOVEMBER",
        "DECEMBER",
      ];
      for (const m of out_.calendar.calendars) {
        const [name, year] = m.month.split(" ");
        for (const d of m.days)
          if (d.events.some((e: any) => re.test(`${e.category} ${e.text}`)))
            out.push(
              parseDemoDate(
                `${String(d.date).padStart(2, "0")}-${String(names.indexOf(name) + 1).padStart(2, "0")}-${year}`,
              )!,
            );
      }
      return out;
    };
    const first = (k: string) => Math.min(...out_.schedule.Schedule[k].map((e: any) => parseDemoDate(e.examDate)!));
    expect(first("CAT1")).toBe(Math.min(...calDays(/CAT\s*-?\s*I\b(?!I)/)));
    expect(first("CAT2")).toBe(Math.min(...calDays(/CAT\s*-?\s*II/)));
    // FAT comes after every CAT and is still ahead of today.
    expect(first("FAT")).toBeGreaterThan(first("CAT2"));
    expect(first("FAT")).toBeGreaterThan(today);
  });

  it("ends attendance within the past week and keeps weekdays", () => {
    const dates = out.attendance.attendance.flatMap((a: any) => a.viewLink.map((v: any) => parseDemoDate(v.date)!));
    const last = Math.max(...dates);
    expect(today - last).toBeGreaterThanOrEqual(0);
    expect(today - last).toBeLessThan(7);
    const before = demo.attendance.attendance[0].viewLink[0].date;
    const after = out.attendance.attendance[0].viewLink[0].date;
    expect((((parseDemoDate(after)! - parseDemoDate(before)!) % 7) + 7) % 7).toBe(0);
  });

  it("regroups the calendar into the shifted months, with upcoming days", () => {
    const months = out.calendar.calendars.map((m: any) => m.month);
    expect(months[0]).toMatch(/^[A-Z]+ 20\d\d$/);
    expect(new Set(months).size).toBe(months.length);
    const total = (cal: any[]) => cal.reduce((n, m) => n + m.days.length, 0);
    expect(total(out.calendar.calendars)).toBe(total(demo.calendar.calendars));
  });

  it("makes the coming weeks teaching days, not a vacation", () => {
    const upcoming: number[] = [];
    for (const m of out.calendar.calendars) {
      const [name, year] = m.month.split(" ");
      const mi = [
        "JANUARY",
        "FEBRUARY",
        "MARCH",
        "APRIL",
        "MAY",
        "JUNE",
        "JULY",
        "AUGUST",
        "SEPTEMBER",
        "OCTOBER",
        "NOVEMBER",
        "DECEMBER",
      ].indexOf(name);
      for (const d of m.days) {
        const n = parseDemoDate(`${String(d.date).padStart(2, "0")}-${String(mi + 1).padStart(2, "0")}-${year}`)!;
        if (n >= today && n < today + 14 && d.events.some((e: any) => e.type === "Instructional Day")) upcoming.push(n);
      }
    }
    expect(upcoming.length).toBeGreaterThanOrEqual(8);
  });

  it("puts the first event ahead and is stable when applied twice", () => {
    const ev = out.registeredEvents.map((e: any) => parseDemoDate(e.date)!);
    expect(Math.min(...ev)).toBeGreaterThan(today);
    expect(rebaseDemoDates(out, NOW)).toEqual(out);
  });
});

describe("demo holidays", () => {
  const at = (now: string) => rebaseDemoDates(structuredClone(demo) as any, new Date(now));
  const labels = (data: any) =>
    data.calendar.calendars.flatMap((m: any) =>
      m.days.map((d: any) => ({ on: `${d.date} ${m.month.split(" ")[0]}`, text: JSON.stringify(d.events) })),
    );

  it("shows no festival outside its own date", () => {
    for (const now of ["2026-12-24T06:00:00Z", "2027-03-10T06:00:00Z", "2027-08-02T06:00:00Z"]) {
      for (const { on, text } of labels(at(now))) {
        if (/Pongal/.test(text)) expect(on).toMatch(/^1[456] JANUARY$/);
        if (/Republic Day/.test(text)) expect(on).toBe("26 JANUARY");
        if (/Christmas/.test(text)) expect(on).toBe("25 DECEMBER");
        expect(text).not.toMatch(/Poosam|Holi\)|Eid|Telugu|Good Friday|Vibrance/);
      }
    }
  });

  it("puts Christmas on 25 December and never moves an exam for a holiday", () => {
    const days = labels(at("2026-12-24T06:00:00Z"));
    expect(days.find((d: any) => d.on === "25 DECEMBER").text).toContain("Christmas");
    for (const { text } of days) if (/CAT/.test(text)) expect(text).not.toMatch(/Holiday/);
  });

  it("moves again from the original days", () => {
    const later = new Date("2027-03-10T06:00:00Z");
    expect(rebaseDemoDates(at("2026-12-24T06:00:00Z"), later).calendar).toEqual(at(later.toISOString()).calendar);
  });
});
