import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/components/custom/shared/BottomSheet", () => ({
  default: ({ children, title }: any) => (
    <div data-testid="bottom-sheet">
      <h2>{title}</h2>
      {children}
    </div>
  ),
}));

import DayDetailSheet from "@/components/custom/attendance/DayDetailSheet";

const day = {
  dateKey: "2026-12-27",
  fullDate: new Date("2026-12-27T00:00:00"),
  dayType: "instructional",
  noClassReason: "",
  dayOrder: null,
  events: [],
  attendance: { courses: [], held: 0, present: 0, absent: 0, onDuty: 0 },
} as any;

const baseProps = {
  day,
  onClose: vi.fn(),
  dayCardsMap: {} as any,
  attendanceByDate: new Map(),
  onCycleTask: vi.fn(),
  onAddTask: vi.fn(),
  notes: { hasNotes: () => false, onToggleNotes: vi.fn() },
  isMoodleConnected: false,
  onConnectMoodle: vi.fn(),
  onOpenCourse: vi.fn(),
};

describe("DayDetailSheet (day-detail surface)", () => {
  it("renders when enabled and hides when day-detail disabled", () => {
    const { rerender, container } = render(<DayDetailSheet {...baseProps} enabled={true} />);
    expect(screen.getByTestId("bottom-sheet")).toBeTruthy();

    rerender(<DayDetailSheet {...baseProps} enabled={false} />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByTestId("bottom-sheet")).toBeNull();
  });

  it("defaults to enabled (fail-open) when prop omitted", () => {
    render(<DayDetailSheet {...baseProps} />);
    expect(screen.getByTestId("bottom-sheet")).toBeTruthy();
  });
});
