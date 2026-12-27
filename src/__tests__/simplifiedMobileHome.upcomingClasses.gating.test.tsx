import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";

type LocalStorageLike = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
};

function installLocalStorage() {
  if (typeof window !== "undefined" && window.localStorage && typeof window.localStorage.clear === "function") {
    return window.localStorage as LocalStorageLike;
  }
  const store = new Map<string, string>();
  const localStorage: LocalStorageLike = {
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(window, "localStorage", { value: localStorage, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  return localStorage;
}

const TODAY = new Date("2026-03-13T09:00:00");
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function defaultProps() {
  return {
    attendanceData: {
      attendance: [
        {
          courseTitle: "Software Engineering",
          courseCode: "BCSE301L",
          slot: "A1+TA1",
          attendancePercentage: 88,
          attendedClasses: 22,
          totalClasses: 25,
        },
      ],
    },
    marksData: { marks: { CGPA: "9.15" } },
    hostelData: null,
    moodleData: [],
    calendarData: {
      calendars: {
        ALL03: {
          events: [
            {
              type: "Instructional Day",
              dates: [{ start: "2026-03-13", end: "2026-03-13", dayOrder: "MON" }],
            },
          ],
        },
      },
    },
    ScheduleData: {
      schedule: {
        A1: ["Monday 08:00-08:50 A-101"],
      },
    },
    settings: { isDayscholarWithBus: false, calendarType: "ALL03", decimalValues: false, tasksInlineOnHome: true },
    setSettings: vi.fn(),
    IDs: { VtopUsername: "24BCE0001" },
    setActiveTab: vi.fn(),
    setActiveSubTab: vi.fn(),
    setActiveAttendanceSubTab: vi.fn(),
    handleReloadRequest: vi.fn().mockResolvedValue(undefined),
    onOpenCommandPalette: vi.fn(),
  };
}

describe("SimplifiedMobileHome upcoming-classes gating", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(TODAY);
    installLocalStorage().clear();
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 1200 });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows timetable/classes section by default and hides it when upcomingClassesEnabled is false", () => {
    const { rerender } = render(<SimplifiedMobileHome {...defaultProps()} />);
    expect(screen.getAllByText("Compact").length).toBeGreaterThan(0);
    expect(screen.getByText("Attendance")).toBeTruthy();

    rerender(<SimplifiedMobileHome {...defaultProps()} upcomingClassesEnabled={false} />);
    expect(screen.queryByText("Compact")).toBeNull();
    expect(screen.queryByText("Detailed")).toBeNull();
    // other home surfaces remain
    expect(screen.getByText("Attendance")).toBeTruthy();
  });

  it("shows timetable/classes section when upcomingClassesEnabled is true", () => {
    render(<SimplifiedMobileHome {...defaultProps()} upcomingClassesEnabled={true} />);
    expect(screen.getAllByText("Compact").length).toBeGreaterThan(0);
  });
});
