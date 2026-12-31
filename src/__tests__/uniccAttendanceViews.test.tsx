// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/designSystem/ScreenFrame", () => ({
  ScreenFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/lib/designSystem/useDesignSystem", () => ({
  useResolvedScreen: () => ({
    enabledFeatures: ["calendar", "od-tracker", "day-detail"],
  }),
}));

vi.mock("../components/custom/attendance/CalendarSubpage", () => ({
  default: () => <div data-testid="calendar-subpage">Calendar Subpage</div>,
}));

vi.mock("../components/custom/attendance/UniCCAttendanceClassesView", () => ({
  default: () => <div data-testid="unicc-classes-view">Classes View</div>,
}));

vi.mock("../components/custom/attendance/TimetableGrid", () => ({
  default: () => <div data-testid="timetable-grid">Timetable Grid</div>,
}));

import DashboardAttendanceFeature from "../components/custom/dashboard/DashboardAttendanceFeature";

const baseProps = {
  activeSubTab: "calendar",
  setActiveSubTab: vi.fn(),
  attendanceData: { attendance: [] } as any,
  calendarData: {},
  scheduleData: {},
  moodleData: [],
  IDs: { VtopUsername: "24BCE0001", VtopPassword: "" } as any,
  settings: {
    calendarType: "ALL",
    currSemesterID: "VL2026",
    targetAttendance: 75,
    decimalValues: false,
    isDayscholarWithBus: false,
  } as any,
  ODhoursData: [],
  ODhoursIsOpen: false,
  setODhoursIsOpen: vi.fn(),
  setIsSubpageOpen: vi.fn(),
  allGradesData: {} as any,
  handleCalendarFetch: vi.fn(async () => {}),
  handleFetchMoodle: vi.fn(async () => {}),
  setActiveTab: vi.fn(),
  onOpenCourse: vi.fn(),
  onSystemBack: vi.fn(),
  loginToVTOP: vi.fn(async () => ({}) as any),
  resetKey: 0,
};

describe("DashboardAttendanceFeature UniCC views", () => {
  it("renders CalendarSubpage directly for non-UniCC shells", () => {
    render(<DashboardAttendanceFeature {...baseProps} isUniCC={false} />);
    expect(screen.getByTestId("calendar-subpage")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Classes" })).toBeNull();
  });

  it("shows Classes, Calendar, and Timetable tabs in UniCC mode", async () => {
    render(<DashboardAttendanceFeature {...baseProps} isUniCC={true} />);
    expect(screen.getByRole("tab", { name: "Classes" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Calendar" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Timetable" })).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));
    expect(screen.getByTestId("calendar-subpage")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Timetable" }));
    expect(await screen.findByTestId("timetable-grid")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Classes" }));
    expect(await screen.findByTestId("unicc-classes-view")).toBeTruthy();
  });
});
