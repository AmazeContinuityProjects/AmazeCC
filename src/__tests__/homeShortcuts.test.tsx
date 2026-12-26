import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { CalendarDays } from "lucide-react";
import HomeShortcuts from "../components/custom/mobile/HomeShortcuts";

const entries = [
  { key: "timetable", label: "Timetable", Icon: CalendarDays, onClick: vi.fn() },
  { key: "exams", label: "Exams", Icon: CalendarDays, onClick: vi.fn() },
  { key: "predictor", label: "Skip predictor", Icon: CalendarDays, onClick: vi.fn() },
  { key: "rooms", label: "Free rooms", Icon: CalendarDays, onClick: vi.fn() },
];

describe("home shortcuts", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("shows three saved pins and opens a searchable list of all shortcuts", () => {
    localStorage.setItem("amazecc_home_shortcuts", JSON.stringify(["rooms", "exams", "timetable", "predictor"]));
    render(<HomeShortcuts all={entries} />);
    const strip = within(screen.getByRole("navigation", { name: "Shortcuts" }));
    expect(strip.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Free rooms",
      "Exams",
      "Timetable",
      "More",
    ]);
    fireEvent.click(strip.getByRole("button", { name: "More" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search shortcuts" }), { target: { value: "predictor" } });
    fireEvent.click(screen.getByRole("button", { name: "Skip predictor" }));
    expect(entries[2].onClick).toHaveBeenCalled();
  });

  it("keeps the predictor's full accessible name while displaying a compact label", () => {
    render(<HomeShortcuts all={entries} />);
    expect(screen.getByRole("button", { name: "Skip predictor" }).textContent).toBe("Skip plan");
  });

  it("shows up to six pins with full names and an All shortcuts button on wide screens", () => {
    render(<HomeShortcuts all={entries} layout="panel" />);
    const panel = within(screen.getByRole("navigation", { name: "Shortcuts" }));
    expect(panel.getByRole("button", { name: "Skip predictor" })).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: "All shortcuts" }));
    expect(screen.getByRole("textbox", { name: "Search shortcuts" })).toBeTruthy();
  });

  it("persists edits, including an empty selection", () => {
    localStorage.setItem("amazecc_home_shortcuts", JSON.stringify(["exams"]));
    const view = render(<HomeShortcuts all={entries} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Shortcuts" })).getByRole("button", { name: "Unpin Exams" }),
    );
    expect(JSON.parse(localStorage.getItem("amazecc_home_shortcuts")!)).toEqual([]);
    view.unmount();
    render(<HomeShortcuts all={entries} />);
    expect(within(screen.getByRole("navigation", { name: "Shortcuts" })).getAllByRole("button")).toHaveLength(1);
  });

  it("reorders pins and the new order shows on Home", () => {
    localStorage.setItem("amazecc_home_shortcuts", JSON.stringify(entries.slice(0, 3).map((e) => e.key)));
    render(<HomeShortcuts all={entries} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const sheet = within(screen.getByRole("dialog", { name: "Shortcuts" }));
    expect(
      (sheet.getByRole("button", { name: `Move ${entries[0].label} up` }) as HTMLButtonElement).hasAttribute(
        "disabled",
      ),
    ).toBe(true);
    fireEvent.click(sheet.getByRole("button", { name: `Move ${entries[2].label} up` }));
    const want = [entries[0].key, entries[2].key, entries[1].key];
    expect(JSON.parse(localStorage.getItem("amazecc_home_shortcuts")!)).toEqual(want);
    fireEvent.click(sheet.getByRole("button", { name: "Reset to default" }));
    expect(JSON.parse(localStorage.getItem("amazecc_home_shortcuts")!)).not.toEqual(want);
  });
});
