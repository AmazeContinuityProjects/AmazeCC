import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";
import { installLocalStorage } from "./helpers/localStorage";

const TODAY = new Date(2026, 8, 29, 10, 0, 0); // Tuesday, 10am local

const course1 = {
  courseCode: "CSE1001",
  courseTitle: "Problem Solving and Programming",
  slotName: "B1",
  attendancePercentage: "92",
  attendedClasses: "23",
  totalClasses: "25",
  courseType: "Theory",
  faculty: "Prof. Ada",
  slotVenue: "SJT 101",
  time: "8:00-8:50",
};

function defaultProps(
  over: Partial<ComponentProps<typeof SimplifiedMobileHome>> = {},
): ComponentProps<typeof SimplifiedMobileHome> {
  return {
    attendanceData: { attendance: [course1] },
    marksData: {
      cgpa: { cgpa: "9.15", creditsEarned: "78" },
    },
    hostelData: {},
    moodleData: [],
    calendarData: {
      calendars: [
        {
          calendarType: "General Semester",
          month: "Sept 2026",
          days: [],
        },
      ],
    },
    ScheduleData: { Schedule: {} },
    settings: {
      showGpa: true,
      decimalValues: false,
    },
    setSettings: vi.fn(),
    IDs: {},
    setActiveTab: vi.fn(),
    setActiveSubTab: vi.fn(),
    setActiveAttendanceSubTab: vi.fn(),
    handleReloadRequest: vi.fn(),
    onOpenCommandPalette: vi.fn(),
    ...over,
  };
}

let ls: Storage;

beforeEach(() => {
  ls = installLocalStorage();
  ls.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(TODAY);
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 1200 });
});

afterEach(() => {
  vi.useRealTimers();
  ls?.clear();
});

describe("SimplifiedMobileHome attendance-summary gating", () => {
  it("shows the Attendance stat tile by default", () => {
    render(<SimplifiedMobileHome {...defaultProps()} />);

    expect(screen.getByText("Attendance")).toBeDefined();
    // rest of home still renders (insight carousel tile)
    expect(screen.getByText("9.15")).toBeDefined();
  });

  it("shows the Attendance stat tile when attendanceSummaryEnabled is true", () => {
    render(<SimplifiedMobileHome {...defaultProps({ attendanceSummaryEnabled: true })} />);

    expect(screen.getByText("Attendance")).toBeDefined();
    expect(screen.getByText("9.15")).toBeDefined();
  });

  it("hides the Attendance stat tile when attendanceSummaryEnabled is false but keeps the rest of home", () => {
    render(<SimplifiedMobileHome {...defaultProps({ attendanceSummaryEnabled: false })} />);

    expect(screen.queryByText("Attendance")).toBeNull();
    // other insight tiles / home content still render
    expect(screen.getByText("9.15")).toBeDefined();
    // home chrome still renders
    expect(screen.getByText(/Good (morning|afternoon|evening)/)).toBeDefined();
  });
});
