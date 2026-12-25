import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";
import WeekView from "../components/custom/timetable/WeekView";
import { installLocalStorage } from "./helpers/localStorage";

// Laptops: "Your day" and the week grid must follow the academic calendar, as
// the phone's day list does. They used to list classes on holidays and exams.
const TUESDAY = new Date(2026, 8, 29, 7, 0, 0);
const course = (courseCode: string, slotName: string) => ({
  courseCode,
  courseTitle: `Course ${courseCode}`,
  slotName,
  courseType: "Theory Only",
  attendancePercentage: "90",
  attendedClasses: "9",
  totalClasses: "10",
  faculty: "Prof. Ada",
  slotVenue: "AB1-101",
});
const working = (date: number) => ({ date, events: [{ text: "Instructional Day", type: "Instructional" }] });

function home(tuesday: unknown[], exams: unknown[] = []) {
  const others = [28, 30].map(working);
  return render(
    <SimplifiedMobileHome
      {...({
        attendanceData: { attendance: [course("CSE1001", "B1"), course("CSE1002", "A1")] },
        marksData: {},
        hostelData: {},
        moodleData: [],
        calendarData: {
          calendars: [
            { calendarType: "General Semester", month: "Sept 2026", days: [...others, { date: 29, events: tuesday }] },
          ],
        },
        ScheduleData: { Schedule: { CAT2: exams } },
        settings: {},
        setSettings: vi.fn(),
        IDs: {},
        setActiveTab: vi.fn(),
        setActiveSubTab: vi.fn(),
        setActiveAttendanceSubTab: vi.fn(),
        handleReloadRequest: vi.fn(),
        onOpenCommandPalette: vi.fn(),
      } as any)}
    />,
  );
}
const stat = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
const tuesdayBlocks = () => screen.queryAllByRole("button", { name: /, Tue \d/ }).length;

let ls: Storage;
beforeEach(() => {
  ls = installLocalStorage();
  ls.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(TUESDAY);
  window.matchMedia = ((query: string) => ({
    matches: query.includes("min-width"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as any;
});
afterEach(() => {
  vi.useRealTimers();
  ls.clear();
});

describe("today on a laptop", () => {
  it("counts classes on a working day", () => {
    home(working(29).events);
    expect(Number(stat("Classes"))).toBeGreaterThan(0);
    expect(tuesdayBlocks()).toBe(Number(stat("Classes")));
  });

  it("has none on a holiday", () => {
    home([{ text: "Holiday", type: "Holiday" }]);
    expect([stat("Classes"), stat("Left today"), stat("Ends")]).toEqual(["0", "0", "Free"]);
    expect(tuesdayBlocks()).toBe(0);
    expect(screen.getAllByText("Holiday").length).toBeGreaterThan(0);
  });

  it("has none on an exam day, even if only the exam list says so", () => {
    home(working(29).events, [{ courseCode: "CSE1001", courseTitle: "X", examDate: "29-09-2026" }]);
    expect(stat("Classes")).toBe("0");
    expect(tuesdayBlocks()).toBe(0);
    expect(screen.getByText("Exam day")).toBeTruthy();
  });
});

describe("week grid with a plan", () => {
  const rows = [course("CSE1001", "B1"), course("CSE1002", "A1")];
  const names = () => screen.queryAllByRole("button", { pressed: false }).map((b) => b.getAttribute("aria-label")!);

  it("draws another weekday's timetable when the calendar says so", () => {
    const { unmount } = render(<WeekView attendance={rows} now={TUESDAY} />);
    const monday = names().filter((n) => n.includes(", Mon "));
    expect(monday.length).toBeGreaterThan(0);
    unmount();
    render(<WeekView attendance={rows} now={TUESDAY} plan={{ SAT: { follows: "MON" } }} />);
    expect(names().filter((n) => n.includes(", Sat "))).toEqual(monday.map((n) => n.replace(", Mon ", ", Sat ")));
  });

  it("says there are no classes when the whole week is off", () => {
    const off = { follows: null, note: "Exam day" };
    render(
      <WeekView
        attendance={rows}
        now={TUESDAY}
        plan={{ MON: off, TUE: off, WED: off, THU: off, FRI: off, SAT: off, SUN: off }}
      />,
    );
    expect(screen.getByText(/No classes this week/)).toBeTruthy();
  });
});
