import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";

afterEach(cleanup);

describe("Home attendance cards", () => {
  it("shows the fixed ring marker and a readable course-risk summary", () => {
    render(
      <SimplifiedMobileHome
        {...({
          attendanceData: {
            attendance: [
              {
                courseCode: "CSE1001",
                courseTitle: "Fundamentals of Artificial Intelligence and Machine Learning",
                slotName: "A1",
                attendancePercentage: "41.86",
                attendedClasses: "18",
                totalClasses: "43",
              },
            ],
          },
          marksData: {},
          hostelData: {},
          moodleData: [],
          calendarData: { calendars: [] },
          ScheduleData: { Schedule: {} },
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
    const meter = screen.getByRole("meter", { name: "42% of classes attended; the mark shows 75%" });
    const attendanceCard = meter.parentElement!.parentElement!;
    expect(within(attendanceCard).getByText("18/43")).toBeTruthy();
    expect(within(attendanceCard).queryByText(/target|below 75/i)).toBeNull();
    expect(meter.querySelector('[data-target-tick="75"]')).toBeTruthy();
    const risk = screen.getByRole("region", { name: "Rotating insights" });
    expect(within(risk).getByText("At risk")).toBeTruthy();
    expect(within(risk).getByText("1 course")).toBeTruthy();
    expect(within(risk).getByText("Lowest 41%")).toBeTruthy();
    expect(within(risk).getByText(/Fundamentals of AI & ML/)).toBeTruthy();
  });
});
