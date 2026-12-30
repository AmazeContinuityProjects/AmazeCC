import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AttendanceCalendarView from "@/components/custom/attendance/AttendanceCalendarView";

const month = (name: string, year: number, days: number) => ({
  month: name,
  year,
  days: Array.from({ length: days }, (_, i) => ({ date: i + 1 })),
});
const calendars = [month("NOVEMBER", 2026, 30), month("DECEMBER", 2026, 31), month("JANUARY", 2027, 31)];

describe("subject calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 2));
  });
  afterEach(() => void vi.useRealTimers());

  it("skips an empty month, counts the marks and answers a tapped day", () => {
    render(
      <AttendanceCalendarView
        compact
        analyzeCalendars={calendars}
        historyList={[
          { date: "14-Dec-2026", status: "Present" },
          { date: "14-Dec-2026", status: "Absent" },
          { date: "21-Dec-2026", status: "On Duty" },
        ]}
      />,
    );
    // January has nothing marked, so it opens on December.
    expect(screen.getByText("On duty 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^14/ }));
    expect(screen.getByText(/14 Dec: Present, Absent/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^15/ }));
    expect(screen.getByText(/15 Dec: no class marked/)).toBeTruthy();
  });

  it("shows classes from months the published calendar leaves out", () => {
    const { rerender } = render(
      <AttendanceCalendarView
        compact
        analyzeCalendars={calendars}
        historyList={[
          { date: "12-Aug-2026", status: "Absent" },
          { date: "14-Dec-2026", status: "Present" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "AUGUST 2026" }));
    expect(screen.getByText("Absent 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^12/ }));
    expect(screen.getByText(/12 Aug: Absent/)).toBeTruthy();

    // No published calendar at all: the classes still show.
    rerender(
      <AttendanceCalendarView
        compact
        key="none"
        analyzeCalendars={[]}
        historyList={[{ date: "12-Aug-2026", status: "Absent" }]}
      />,
    );
    expect(screen.getByText("Absent 1")).toBeTruthy();
  });

  // VTOP sends 07/12/2026 for 7 December. Read month first, it showed in July
  // and 14/12 vanished.
  it.each(["/", "-"])("reads VTOP's day-first dates (%s)", (sep) => {
    const on = (day: string) => [day, "12", "2026"].join(sep);
    render(
      <AttendanceCalendarView
        compact
        analyzeCalendars={calendars}
        historyList={[
          { date: on("07"), status: "Present" },
          { date: on("14"), status: "Absent" },
        ]}
      />,
    );
    expect(screen.queryByRole("button", { name: /JULY/ })).toBeNull();
    expect(screen.getByText("Present 1")).toBeTruthy();
    expect(screen.getByText("Absent 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^7/ }));
    expect(screen.getByText(/7 Dec: Present/)).toBeTruthy();
  });
});
