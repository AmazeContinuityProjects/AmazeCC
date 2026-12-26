import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AssessmentRegimenEditor from "@/components/custom/exams/marks-predictor/AssessmentRegimenEditor";
import { computeComponentStats, type PredictorAssessment } from "@/lib/marksPredictor";

const theory: PredictorAssessment[] = [
  { id: "c1", title: "CAT - I", maxMark: 50, weightagePercent: 30, scoredMark: 40, component: "theory" },
  { id: "c2", title: "DA", maxMark: 30, weightagePercent: 30, scoredMark: 25, component: "theory" },
  { id: "f", title: "FAT", maxMark: 100, weightagePercent: 40, scoredMark: 38, component: "theory" },
];

describe("re-evaluated marks", () => {
  it("lets a published FAT mark be revised and keeps the VTOP mark", () => {
    const onUpdate = vi.fn();
    render(
      <AssessmentRegimenEditor
        courseCode="BCSE101L"
        isEmbedded={false}
        theoryAssessments={theory}
        labAssessments={[]}
        theoryCredits={3}
        labCredits={0}
        onUpdateAssessments={onUpdate}
        onClose={() => {}}
      />,
    );
    const input = screen.getByLabelText("Mark for FAT, out of 100");
    fireEvent.change(input, { target: { value: "52" } });
    expect(screen.getByText(/VTOP posted 38/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Apply Regimen/));
    const fat = onUpdate.mock.calls[0][0].find((a: PredictorAssessment) => a.id === "f");
    expect(fat.scoredMark).toBe(52);
    expect(fat.vtopMark).toBe(38);
  });

  it("clears the revision when the VTOP mark is typed back", () => {
    const onUpdate = vi.fn();
    render(
      <AssessmentRegimenEditor
        courseCode="BCSE101L"
        isEmbedded={false}
        theoryAssessments={[{ ...theory[2], scoredMark: 52, vtopMark: 38 }, theory[0], theory[1]]}
        labAssessments={[]}
        theoryCredits={3}
        labCredits={0}
        onUpdateAssessments={onUpdate}
        onClose={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("Mark for FAT, out of 100"), { target: { value: "38" } });
    fireEvent.click(screen.getByText(/Apply Regimen/));
    const fat = onUpdate.mock.calls[0][0].find((a: PredictorAssessment) => a.id === "f");
    expect(fat.scoredMark).toBe(38);
    expect(fat.vtopMark).toBeUndefined();
  });

  it("carries the VTOP mark into the computed stats", () => {
    const stats = computeComponentStats([{ ...theory[2], scoredMark: 52, vtopMark: 38 }], "theory", 3);
    expect((stats.assessments[0] as { vtopMark?: number }).vtopMark).toBe(38);
  });
});
