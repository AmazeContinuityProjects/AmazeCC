// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/designSystem/ScreenFrame", () => ({
  ScreenFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/lib/designSystem/useDesignSystem", () => ({
  useDesignSystemId: () => "classic",
  useResolvedScreen: () => ({
    enabledFeatures: ["calendar", "od-tracker", "day-detail"],
  }),
}));

vi.mock("../components/custom/attendance/CalendarSubpage", () => ({
  default: () => <div data-testid="calendar-subpage">Calendar Subpage</div>,
}));

vi.mock("../components/custom/attendance/UniCCAttendanceClassesView", () => ({
  default: () => <div data-testid="unicc-classes-view">Weekly Attendance View</div>,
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
    expect(screen.queryByRole("tab", { name: "Attendance" })).toBeNull();
  });

  it("shows Attendance and Calendar tabs in UniCC mode (matching UniCC AttendanceSubsTabs)", async () => {
    render(<DashboardAttendanceFeature {...baseProps} isUniCC={true} />);
    expect(screen.getByRole("tab", { name: "Attendance" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Calendar" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Timetable" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));
    expect(screen.getByTestId("calendar-subpage")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Attendance" }));
    expect(await screen.findByTestId("unicc-classes-view")).toBeTruthy();
  });
});
