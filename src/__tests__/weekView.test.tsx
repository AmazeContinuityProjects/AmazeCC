import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import WeekView, { courseAcronym } from "../components/custom/timetable/WeekView";

const rows = [
  {
    courseCode: "BCSE302L",
    courseTitle: "Database Systems",
    courseType: "Theory Only",
    slotName: "A2",
    slotVenue: "AB3-204",
    faculty: "RAMESH KUMAR",
  },
  {
    courseCode: "BCSE302P",
    courseTitle: "Database Systems Lab",
    courseType: "Lab Only",
    slotName: "L1+L2",
    slotVenue: "AB1-209",
    faculty: "RAMESH KUMAR",
  },
];

describe("WeekView", () => {
  it("makes short forms from course names", () => {
    expect(courseAcronym("Data Structures and Algorithms")).toBe("DSA");
    expect(courseAcronym("Physics")).toBe("PHYS");
    expect(courseAcronym("Computer Architecture and Organization")).toBe("CAO");
  });

  it("draws one block per class with names, rooms and no empty slot codes", () => {
    render(<WeekView attendance={rows} now={new Date(2026, 10, 25, 9, 20)} />);
    const blocks = screen.getAllByRole("button", { pressed: false });
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("A1")).toBeNull();
    expect(screen.getAllByText("Database Systems").length).toBeGreaterThan(0);
    // The key lists a theory and its lab once, with a Lab tag.
    const key = screen.getByRole("list", { name: "Courses" });
    expect(key.querySelectorAll("li")).toHaveLength(1);
    expect(key.textContent).toContain("Database Systems");
    expect(key.textContent).toContain("Lab");
  });

  it("gives a theory and its lab the same colour", () => {
    const { container } = render(<WeekView attendance={rows} now={new Date(2026, 10, 25, 9, 20)} />);
    const edges = new Set(
      Array.from(container.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")).map(
        (b) => b.style.borderLeftColor,
      ),
    );
    expect(edges.size).toBe(1);
  });

  it("shows a class's details when tapped", () => {
    render(<WeekView attendance={rows} now={new Date(2026, 10, 25, 9, 20)} />);
    const lab = screen
      .getAllByRole("button")
      .find((b) => /Database Systems Lab/.test(b.getAttribute("aria-label") ?? ""))!;
    fireEvent.click(lab);
    expect(lab.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByText(/Ramesh Kumar/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/AB1-209/).length).toBeGreaterThan(0);
  });

  it("says so when there are no classes", () => {
    render(<WeekView attendance={[]} />);
    expect(screen.getByText(/No classes in your timetable yet/)).toBeTruthy();
  });
});
