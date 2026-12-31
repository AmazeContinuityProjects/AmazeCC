import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DashboardHomeFeature from "../components/custom/dashboard/DashboardHomeFeature";
import { setFeatureDecision } from "@/lib/designSystem/features";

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

describe("DashboardHomeFeature (heavy real route/component mount)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(TODAY);
    installLocalStorage().clear();
    document.documentElement.dataset.designSystem = "classic";
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 1200 });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("mounts real home route component (ScreenFrame + real SimplifiedHome) without dynamic-child mocking", () => {
    const { container } = render(<DashboardHomeFeature {...defaultProps()} />);
    // real screen frame
    expect(container.querySelector('[data-screen="home"]')).toBeTruthy();
    // real child content rendered
    expect(screen.getByText("Attendance")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Week" })).toBeTruthy();
  });

  it("reflects feature decision gating in the real mounted home route", () => {
    const { rerender, container } = render(<DashboardHomeFeature {...defaultProps()} />);
    expect(screen.getByText("Attendance")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Week" })).toBeTruthy();

    setFeatureDecision("attendance-summary", { enabled: false }, "classic");
    setFeatureDecision("upcoming-classes", { enabled: false }, "classic");
    rerender(<DashboardHomeFeature {...defaultProps()} />);

    expect(container.querySelector('[data-screen="home"]')).toBeTruthy();
    expect(screen.queryByText("Attendance")).toBeNull();
    expect(screen.queryByRole("group", { name: "Week" })).toBeNull();
  });
});
