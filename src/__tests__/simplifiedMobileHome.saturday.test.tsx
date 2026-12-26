import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";
import { installLocalStorage } from "./helpers/localStorage";

/**
 * Ticket #23: a student who never chose a Saturday timetable setting saw their
 * Monday timetable on a Saturday. The home screen used to fall back to "MON"
 * where the other timetable screens fall back to "SAT", so the day-card map
 * filled SAT with Monday slots and the free-day state was never reached.
 *
 * These tests render the real page with "today" pinned to an ordinary Saturday
 * and an attendance list that only has Monday classes. No calendar entry means
 * no holiday and no published day order, so the only thing that can decide the
 * timetable is the Saturday setting — which is unset in the first case.
 */

const SATURDAY = new Date(2026, 8, 26, 10, 0, 0); // Sat 26 Sep 2026, 10am local

/** A1 lives on MON (and WED); SAT has only its own X/Y/Z/S slots. */
const mondayClass = {
  courseCode: "CSE1001",
  courseTitle: "Problem Solving and Programming",
  slotName: "A1",
  attendancePercentage: "92",
  attendedClasses: "23",
  totalClasses: "25",
  courseType: "Theory",
  faculty: "Prof. Ada",
  time: "8:00-8:50",
};

function props(over: Record<string, unknown> = {}) {
  return {
    attendanceData: { attendance: [mondayClass] },
    marksData: {},
    hostelData: {},
    moodleData: [],
    calendarData: {
      calendars: [
        {
          calendarType: "General Semester",
          month: "Sept 2026",
          days: [], // no holiday, no "Instructional Day Order" for this Saturday
        },
      ],
    },
    ScheduleData: { Schedule: {} },
    settings: {},
    setSettings: vi.fn(),
    IDs: {},
    setActiveTab: vi.fn(),
    setActiveSubTab: vi.fn(),
    setActiveAttendanceSubTab: vi.fn(),
    handleReloadRequest: vi.fn(),
    onOpenCommandPalette: vi.fn(),
    ...over,
  } as any;
}

let ls: Storage;

beforeEach(() => {
  ls = installLocalStorage();
  // The student never opened the Saturday setting: no key at all.
  ls.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(SATURDAY);
});

afterEach(() => {
  vi.useRealTimers();
  ls?.clear();
});

describe("Saturday on the simplified mobile home", () => {
  it("lists no classes when the Saturday setting is unset and no day order was published", () => {
    render(<SimplifiedMobileHome {...props()} />);

    // The selected day defaults to today, which is Saturday, and the calendar
    // has no entry for it — so there is nothing to override the empty SAT map.
    // Our Home's empty state (upstream said "No classes on SAT!").
    expect(screen.getByText("Free day.")).toBeDefined();
    expect(screen.queryByText(mondayClass.courseTitle)).toBeNull();
  });

  it("still follows Monday when the student explicitly chose it", () => {
    ls.setItem("saturday_timetable_override", "MON");
    render(<SimplifiedMobileHome {...props()} />);

    // An explicit choice is not a fallback: the Saturday column is Monday's.
    // At 10am the 8:00 class is over, so Home folds it ("1 class done").
    expect(screen.getByRole("button", { name: /1 class done/i })).toBeDefined();
    expect(screen.queryByText("Free day.")).toBeNull();
  });
});
