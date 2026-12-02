import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import SimplifiedAcademicsPage from "../components/custom/exams/SimplifiedAcademicsPage";

/**
 * The academics home screen on the first days of a semester: VTOP has no
 * attendance rows yet. The course list must come from the FFCS registered
 * courses, and a student with none must see why the list is empty.
 *
 * This jsdom environment has no `localStorage`, so the same in-memory shim the
 * other storage-backed suites install is used here.
 */
function installLocalStorage() {
  const map = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "localStorage", { value: stub, configurable: true, writable: true });
  Object.defineProperty(window, "localStorage", { value: stub, configurable: true, writable: true });
  return stub;
}

const store = installLocalStorage();

beforeEach(() => {
  store.clear();
});

function saveRegisteredCourses() {
  store.setItem(
    "ffcs_timetables",
    JSON.stringify([
      {
        id: "plan-1",
        name: "Winter plan",
        courses: [
          {
            id: "c1",
            code: "BCSE301",
            title: "Software Engineering",
            slots: ["A1", "L1", "L2"],
            faculty: "Prof A",
            venue: "",
            credits: "4",
            type: "",
            color: "bg-blue-600",
          },
        ],
      },
    ]),
  );
  store.setItem("ffcs_activeTimetableId", "plan-1");
}

describe("academics course list with no attendance yet", () => {
  it("shows the registered courses from the FFCS planner", () => {
    saveRegisteredCourses();
    render(<SimplifiedAcademicsPage marksData={{}} attendanceData={{ attendance: [] }} />);

    expect(screen.getByText("Software Engineering")).toBeDefined();
    expect(screen.getByText("1 course")).toBeDefined();
    expect(screen.getByText(/From your FFCS timetable/)).toBeDefined();
    expect(screen.queryByText("Classes not published yet")).toBeNull();
  });

  it("explains the empty list when there are no registered courses", () => {
    render(<SimplifiedAcademicsPage marksData={{}} attendanceData={{ attendance: [] }} />);

    expect(screen.getByText("Classes not published yet")).toBeDefined();
    expect(screen.getByRole("button", { name: /Open FFCS Planner/ })).toBeDefined();
  });

  it("keeps the attendance rows when VTOP has them", () => {
    saveRegisteredCourses();
    render(
      <SimplifiedAcademicsPage
        marksData={{}}
        attendanceData={{
          attendance: [{ courseCode: "BMAT201", courseTitle: "Calculus", courseType: "Theory Only", slotName: "B1" }],
        }}
      />,
    );

    expect(screen.getByText("Calculus")).toBeDefined();
    expect(screen.queryByText("Software Engineering")).toBeNull();
    expect(screen.queryByText(/From your FFCS timetable/)).toBeNull();
  });
});
