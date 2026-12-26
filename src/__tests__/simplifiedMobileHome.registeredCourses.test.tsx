import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";

/**
 * The home timetable on the first days of a semester: VTOP has no attendance
 * rows yet, so the classes come from the FFCS registered courses. A class with
 * no attendance shows no percentage.
 *
 * This jsdom environment has no `localStorage`, so the same in-memory shim the
 * other storage-backed suites install is used here.
 */
function installLocalStorage() {
  const map = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "localStorage", { value: stub, configurable: true, writable: true });
  Object.defineProperty(window, "localStorage", { value: stub, configurable: true, writable: true });
  return stub;
}

const store = installLocalStorage();

const TODAY = new Date(2026, 11, 8, 7, 0, 0); // a Tuesday, before the first class

function renderHome() {
  return render(
    <SimplifiedMobileHome
      {...({
        attendanceData: { attendance: [] },
        marksData: {},
        hostelData: {},
        moodleData: [],
        calendarData: { calendars: [] },
        ScheduleData: {},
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

beforeEach(() => {
  store.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("home timetable with no attendance yet", () => {
  it("shows today's registered classes without an attendance figure", () => {
    store.setItem(
      "ffcs_timetables",
      JSON.stringify([
        {
          id: "plan-1",
          name: "Winter plan",
          courses: [
            {
              id: "c1",
              code: "BCSE301",
              title: "Software Engineering",
              slots: ["B1"],
              faculty: "Prof A",
              venue: "",
              credits: "3",
              type: "",
              color: "bg-blue-600",
            },
          ],
        },
      ]),
    );
    store.setItem("ffcs_activeTimetableId", "plan-1");

    renderHome();

    expect(screen.getAllByText("Software Engineering").length).toBeGreaterThan(0);
    expect(screen.queryByText("0/0")).toBeNull();
  });

  it("shows no class when there are no registered courses", () => {
    renderHome();

    expect(screen.queryByText("Software Engineering")).toBeNull();
  });
});
