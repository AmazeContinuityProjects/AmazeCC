import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ExamWeekCard from "@/components/custom/mobile/ExamWeekCard";
import { buildExamRows } from "@/lib/examSchedule";
import { examWeek } from "@/lib/examPrep";

const now = new Date(2027, 0, 3, 10);
const rows = buildExamRows(
  {
    CAT2: [
      { courseCode: "BMAT201L", courseTitle: "Complex Variables", examDate: "02-Jan-2027" },
      {
        courseCode: "BCSE302L",
        courseTitle: "Database Systems",
        examDate: "04-Jan-2027",
        examTime: "02:00 PM - 03:30 PM",
        venue: "AB1-204",
        seatNo: "7",
      },
      { courseCode: "BCSE303L", courseTitle: "Operating Systems", examDate: "06-Jan-2027" },
    ],
  },
  now,
);

describe("exam week card", () => {
  it("leads with the next paper, where to sit, and the rest of the series", () => {
    render(
      <ExamWeekCard
        week={examWeek(rows, now)!}
        plannable={2}
        onAddTasks={vi.fn()}
        onOpenTasks={vi.fn()}
        onOpenSchedule={vi.fn()}
      />,
    );
    expect(screen.getByRole("region", { name: "CAT2 exam week" })).toBeTruthy();
    expect(screen.getByText("Tomorrow")).toBeTruthy();
    expect(screen.getByText("Database Systems")).toBeTruthy();
    expect(screen.getByText(/02:00 PM - 03:30 PM \/\/ AB1-204 \/\/ Seat 7/)).toBeTruthy();
    expect(screen.getByText("Operating Systems")).toBeTruthy();
    expect(screen.getByText("1 of 3 done")).toBeTruthy();
  });

  it("plans revision once, then points to the tasks", () => {
    const add = vi.fn();
    const open = vi.fn();
    const week = examWeek(rows, now)!;
    const { rerender } = render(
      <ExamWeekCard week={week} plannable={2} onAddTasks={add} onOpenTasks={open} onOpenSchedule={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /plan revision \(2 tasks\)/i }));
    expect(add).toHaveBeenCalledTimes(1);
    rerender(<ExamWeekCard week={week} plannable={0} onAddTasks={add} onOpenTasks={open} onOpenSchedule={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /revision planned/i }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("offers marks needed for FAT papers only", () => {
    const fatRows = buildExamRows(
      { FAT: [{ courseCode: "BCSE302L", courseTitle: "Database Systems", examDate: "04-Jan-2027" }] },
      now,
    );
    const need = vi.fn();
    render(
      <ExamWeekCard
        week={examWeek(fatRows, now)!}
        plannable={0}
        onAddTasks={vi.fn()}
        onOpenTasks={vi.fn()}
        onOpenSchedule={vi.fn()}
        onMarksNeeded={need}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /marks needed/i }));
    expect(need).toHaveBeenCalledWith("BCSE302L");
  });

  it("does not offer marks needed for a CAT", () => {
    render(
      <ExamWeekCard
        week={examWeek(rows, now)!}
        plannable={0}
        onAddTasks={vi.fn()}
        onOpenTasks={vi.fn()}
        onOpenSchedule={vi.fn()}
        onMarksNeeded={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /marks needed/i })).toBeNull();
  });
});
