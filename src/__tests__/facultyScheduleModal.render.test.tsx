import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FacultyScheduleModal from "../components/custom/exams/FFCS/components/modals/FacultyScheduleModal";
import { buildFacultyNameGroups, type FacultyOffering } from "../components/custom/exams/FFCS/logic/facultyGroups";

/**
 * The modal is portalled to <body>, so it is queried on `document.body` rather
 * than the render container. The portal is the fix for the modal landing below
 * the fold inside an animated ancestor — see the note in the component.
 */

const offering = (over: Partial<FacultyOffering> = {}): FacultyOffering => ({
  CODE: "BCSE101",
  TITLE: "Programming",
  TYPE: "TH",
  CREDITS: "3",
  SLOT: "A1",
  FACULTY: "PARTHIBAN V",
  ROOM: "AB3-101",
  ...over,
});

describe("FacultyScheduleModal", () => {
  it("renders the faculty list through a portal", () => {
    const groups = buildFacultyNameGroups([offering()]);
    render(<FacultyScheduleModal open onClose={() => {}} groups={groups} />);

    expect(document.body.textContent).toContain("Faculty Schedule");
    expect(document.body.textContent).toContain("PARTHIBAN V");
  });

  it("lands on the first matching group's schedule", () => {
    const groups = buildFacultyNameGroups([offering()]);
    render(<FacultyScheduleModal open onClose={() => {}} groups={groups} initialFaculty="V PARTHIBAN" />);

    expect(document.body.textContent).toContain("PARTHIBAN");
    // The schedule view lists the courses taught (stacked rows, no table).
    expect(document.body.textContent).toContain("Courses taught");
  });

  it("renders nothing while closed", () => {
    const groups = buildFacultyNameGroups([offering()]);
    render(<FacultyScheduleModal open={false} onClose={() => {}} groups={groups} />);

    expect(document.body.textContent).not.toContain("Faculty Schedule");
  });

  it("shows the week at real times; tapping a class shows its day, time and room", () => {
    const groups = buildFacultyNameGroups([offering()]);
    render(<FacultyScheduleModal open onClose={() => {}} groups={groups} initialFaculty="V PARTHIBAN" />);

    // A1 meets on Monday: one block, named for the course and its room.
    const block = screen
      .getAllByRole("button")
      .find((b) => /^Programming, Mon /.test(b.getAttribute("aria-label") ?? ""));
    expect(block).toBeTruthy();
    expect(block!.getAttribute("aria-label")).toContain("AB3-101");
    fireEvent.click(block!);

    const details = screen.getByRole("status");
    expect(details.textContent).toContain("BCSE101 · Mon");
    expect(details.textContent).toContain("AB3-101");
  });

  it("renders the faculty count badge next to slot and opens SlotFacultySwapSheet with Download JPEG", async () => {
    const offering1 = offering({ FACULTY: "PARTHIBAN V", SLOT: "A1", ERP_ID: "1001" });
    const offering2 = offering({ FACULTY: "SURESH K", SLOT: "A1", ERP_ID: "1002" });
    const groups = buildFacultyNameGroups([offering1, offering2]);

    render(<FacultyScheduleModal open onClose={() => {}} groups={groups} initialFaculty="PARTHIBAN V" />);

    // Should display count '2' in the badge for slot A1
    const countBadge = Array.from(document.body.querySelectorAll("button")).find((button) =>
      button.title?.includes("2 faculty teach this slot"),
    );
    expect(countBadge).toBeTruthy();
    expect(countBadge?.textContent).toContain("2");

    // Click the badge to open SlotFacultySwapSheet
    fireEvent.click(countBadge!);

    // The swap sheet is a lazily-loaded chunk, so await its content instead
    // of asserting synchronously.
    expect(await screen.findByText("Faculty in this Slot", {}, { timeout: 10000 })).toBeTruthy();
    expect(document.body.textContent).toContain("How to Pick It Out in FFCS");
    expect(await screen.findByTestId("download-faculty-jpeg-btn", {}, { timeout: 10000 })).toBeTruthy();
    expect(document.body.textContent).toContain("SURESH K");
  });
});
