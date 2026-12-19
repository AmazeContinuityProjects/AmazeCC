import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { installLocalStorage } from "./helpers/localStorage";

// The network seam: no two-server fetch in a render test. The objects are
// created once (vi.hoisted) because the real hook returns stable state - a
// fresh object per render would make the merged stats memo change every render
// and re-run the async remap forever.
const statSources = vi.hoisted(() => ({
  amazecc: { byClass: {}, answered: 0, requested: 0, failed: 0 },
  unicc: { byClass: {}, answered: 0, requested: 0, failed: 0 },
  isLoading: false,
  refresh: () => {},
}));
vi.mock("../components/custom/exams/marks-predictor/useClassStatSources", () => ({
  useClassStatSources: () => statSources,
}));

import MarksPredictorTab from "../components/custom/exams/MarksPredictorTab";

const store = installLocalStorage();

const marksData = {
  courses: [
    {
      classNbr: "CH2026270100001",
      courseCode: "BCSE1001",
      courseTitle: "Problem Solving",
      courseType: "Theory Only",
      courseSystem: "ACE",
      credits: 3,
      slot: "A1",
      assessments: [
        {
          slNo: "1",
          title: "CAT - I",
          maxMark: "50",
          weightagePercent: "15",
          status: "Completed",
          scoredMark: "40",
          weightageMark: "12",
        },
      ],
    },
  ],
  cgpa: { cgpa: "9.0", creditsEarned: "40" },
};

beforeEach(() => store.clear());
afterEach(() => cleanup());

describe("subject list rows", () => {
  it("leads with a grade tile and names the grade for assistive tech", async () => {
    render(<MarksPredictorTab marksData={marksData} attendance={[]} />);
    expect(await screen.findByText("Problem Solving")).toBeTruthy();

    const row = screen.getByText("Problem Solving").closest("button");
    expect(row).toBeTruthy();

    // Decorative tile...
    const tile = row!.querySelector("span[aria-hidden='true']");
    expect(tile?.textContent?.trim()).toMatch(/^[SABCDEF–]$/);

    // ...and the same fact, in words, for a screen reader.
    const hidden = row!.querySelector("span.sr-only");
    expect(hidden?.textContent).toMatch(/Predicted grade/);
  });
});
