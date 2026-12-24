import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OverallAttendancePredictor from "@/components/custom/attendance/OverallAttendancePredictor";

vi.mock("@/store", async () => {
  const { atom } = await import("jotai");
  return { unifiedAcademicsAtom: atom(null) };
});
vi.mock("@/components/custom/shared/primitives", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/custom/shared/primitives")>()),
  PageShell: ({ children }) => <main>{children}</main>,
}));

afterEach(() => vi.useRealTimers());

describe("Skip predictor modes", () => {
  it("shows course-specific projections, validates input, and restores the date simulation", async () => {
    vi.setSystemTime(new Date(2030, 0, 7, 12)); // Monday
    const course = {
      courseCode: "TEST101",
      courseTitle: "Data Structures",
      courseType: "Embedded Theory",
      slotName: "A1",
      attendedClasses: 7,
      totalClasses: 10,
    };
    const { unmount } = render(
      <OverallAttendancePredictor
        attendanceData={[course]}
        dayCardsMap={{ MON: [{ courseCode: course.courseCode }], FRI: [{ courseCode: course.courseCode }] }}
        analyzeCalendars={[
          {
            month: "January 2030",
            days: [
              { date: 7, weekday: "Monday", type: "working" },
              { date: 11, weekday: "Friday", type: "working" },
              { date: 14, weekday: "Monday", type: "holiday" },
            ],
          },
        ]}
      />,
    );
    // No mode bar: "I skip N classes" opens the count view, a link comes back.
    const countMode = () => screen.getByRole("button", { name: /^skip n classes$/i });
    const dateMode = () => screen.getByRole("button", { name: /back to day by day/i });
    // Tap the only Friday in the window: absent that day (the Fridays preset went).
    const friday = screen
      .getAllByRole("button")
      .find((b) => /FRI/.test(b.textContent ?? "") && /11/.test(b.textContent ?? ""));
    fireEvent.click(friday!);
    const projected = () => screen.getByText("Projected").nextElementSibling.textContent;
    expect(projected()).toBe("66.67%");

    fireEvent.click(countMode());
    const input = screen.getByRole("textbox", { name: /upcoming classes to skip/i });
    const countProjected = () => screen.getByText("Predicted attendance").nextElementSibling.textContent;
    expect(screen.getByRole("button", { name: "Course" }).textContent).toContain("TEST101");
    expect(screen.getByText("Current attendance").nextElementSibling.textContent).toBe("70.00%");
    expect(screen.getByText("Remaining classes").nextElementSibling.textContent).toBe("2");
    expect(countProjected()).toBe("75.00%");
    fireEvent.change(input, { target: { value: "1" } });
    expect(countProjected()).toBe("66.67%");
    expect(screen.getByText(/attend 5 class sessions/i)).toBeDefined();
    fireEvent.change(input, { target: { value: "3" } });
    expect(screen.getByRole("alert").textContent).toMatch(/only 2 classes remain/i);
    expect(countProjected()).toBe("—");
    fireEvent.change(input, { target: { value: "1.5" } });
    expect(screen.getByRole("alert").textContent).toMatch(/whole number/i);
    fireEvent.change(input, { target: { value: "2" } });
    fireEvent.click(dateMode());
    expect(projected()).toBe("66.67%");
    fireEvent.click(countMode());
    expect(countProjected()).toBe("58.33%");
    await act(async () => unmount());
  });

  it("counts to CAT II once the calendar arrives, and shows courses at risk now", () => {
    vi.setSystemTime(new Date(2030, 0, 7, 12));
    const course = { courseCode: "TEST101", courseTitle: "Data", slotName: "A1", attendedClasses: 7, totalClasses: 10 };
    const page = (impDates?: any) => (
      <OverallAttendancePredictor
        attendanceData={[course]}
        dayCardsMap={{ MON: [{ courseCode: "TEST101" }] }}
        analyzeCalendars={[]}
        impDates={impDates}
      />
    );
    const { rerender } = render(page());
    const target = () => screen.getByText("At risk now").parentElement!.textContent;
    expect(target()).toContain("by LID");
    rerender(page({ cat1Date: null, cat2Date: new Date(2030, 0, 30), lidLabDate: null, lidTheoryDate: null }));
    expect(target()).toContain("by CAT II");
    expect(screen.getByText("At risk now").nextElementSibling!.textContent).toBe("1");
  });
});
