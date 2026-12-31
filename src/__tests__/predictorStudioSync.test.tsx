import { installLocalStorage } from "./helpers/localStorage";
installLocalStorage();

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import { predictorData } from "@/lib/predictorData";
import { storage } from "@/lib/storage";
import type { GradeResultsMap } from "@/types/data/allgrades";

const { sync, closeSession } = vi.hoisted(() => ({ sync: vi.fn(), closeSession: vi.fn() }));

vi.mock("@/lib/sync-engine", () => ({ syncEngine: { sync } }));
vi.mock("@/lib/sync-engine/sync-session", () => ({
  appendSyncLine: vi.fn(),
  closeSyncSession: closeSession,
  openLoginSyncSession: vi.fn(),
  openSyncSession: vi.fn(),
  useSyncSession: () => ({ open: false }),
}));
vi.mock("next/dynamic", () => ({
  default: () =>
    function Tab({
      marksData,
      allGradesData,
      banner,
    }: {
      marksData: unknown;
      allGradesData?: { grades?: unknown } | null;
      banner?: ReactNode;
    }) {
      return (
        <div>
          {banner}
          <output data-testid="props">{JSON.stringify({ marksData, grades: allGradesData?.grades ?? null })}</output>
        </div>
      );
    },
}));

import PredictorStudio from "@/components/custom/predictor/PredictorStudio";

const SEM = PREDICTOR_PUBLIC_SEMESTER.vtopId;
const props = () => JSON.parse(screen.getByTestId("props").textContent ?? "{}");

const saveMarks = () => {
  predictorData.marks.set(SEM, { courses: [{ courseCode: "BAMAT209" }] });
  predictorData.attendance.set(SEM, { semester: SEM, attendance: [] });
  return { courses: 1 };
};

beforeEach(() => {
  localStorage.clear();
  sync.mockReset();
  closeSession.mockReset();
});
afterEach(cleanup);

const pressSync = async () => {
  render(<PredictorStudio />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /sync fall data/i }));
  });
};

describe("predictor sync", () => {
  it("fetches released grades along with the marks", async () => {
    const grades: GradeResultsMap = {
      [SEM]: {
        gpa: null,
        grades: [
          {
            slNo: "1",
            courseCode: "BCSE355L",
            courseTitle: "Course",
            courseType: "Theory",
            grandTotal: "90",
            grade: "A",
            courseId: null,
          },
        ],
      },
    };
    sync.mockImplementation(async (op: string) => {
      if (op === "predictor") return saveMarks();
      storage.allGrades.set({ grades });
    });

    await pressSync();

    await waitFor(() => expect(props().grades).toEqual(grades));
    expect(sync.mock.calls.map(([op]) => op)).toEqual(["predictor", "all-grades"]);
    expect(closeSession).toHaveBeenCalledWith(1200, "success");
  });

  it("keeps the synced marks when the grades request fails", async () => {
    sync.mockImplementation(async (op: string) => {
      if (op === "predictor") return saveMarks();
      throw new Error("VTOP timed out");
    });

    await pressSync();

    await waitFor(() => expect(props().marksData.courses).toHaveLength(1));
    expect(closeSession).toHaveBeenCalledWith(3000, "error");
  });
});
