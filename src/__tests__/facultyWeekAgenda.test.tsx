import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FacultyWeekAgenda } from "@/components/custom/exams/FFCS/components/modals/FacultyDayView";
import type { AddedCourse } from "@/lib/ffcsTypes";

vi.mock("@/components/custom/timetable/SlotDetailSheet", () => ({
  default: ({ cell, dayName, onClose }) => (
    <button onClick={onClose}>
      Close {dayName} {cell.course.code} details
    </button>
  ),
}));

describe("FacultyWeekAgenda", () => {
  it("orders classes by time, merges lab periods and opens class details", () => {
    const first: AddedCourse = {
      id: "theory",
      code: "TEST101",
      title: "Data Structures",
      type: "Theory",
      slots: ["A1"],
      venue: "AB3-201",
      credits: "3",
      faculty: "Demo Faculty",
      color: "bg-blue-600",
    };
    const lab: AddedCourse = {
      ...first,
      id: "lab",
      code: "TEST102",
      title: "Programming Lab",
      type: "Lab",
      slots: ["L3", "L4"],
      venue: "AB3-004",
    };
    const { unmount } = render(
      <FacultyWeekAgenda
        courses={[lab, first]}
        periods={{
          theory: [
            { start: "08:00 AM", end: "08:50 AM", days: { mon: "A1" } },
            { start: "09:00 AM", end: "09:50 AM", days: { tue: "B1" } },
            { start: "10:00 AM", end: "10:50 AM", days: { tue: "C1" } },
          ],
          lab: [
            { start: "09:00 AM", end: "09:50 AM", days: { mon: "L3" } },
            { start: "10:00 AM", end: "10:50 AM", days: { mon: "L4" } },
          ],
        }}
      />,
    );
    const monday = screen.getByRole("heading", { name: "Monday" }).closest("section");
    const [firstRow, labRow] = within(monday).getAllByRole("button");
    expect(firstRow.textContent).toContain("8:00–8:50");
    expect(firstRow.textContent).toContain("TEST101 · A1 · AB3-201");
    expect(labRow.textContent).toContain("9:00–10:50");
    expect(labRow.textContent).toContain("TEST102 · L3+L4 · AB3-004");
    fireEvent.click(labRow);
    fireEvent.click(screen.getByRole("button", { name: "Close Monday TEST102 details" }));
    unmount();
  });
});
