import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { computeCoursePrediction, type PredictorAssessment } from "../lib/marksPredictor";
import { gradeAt, type ClassStats } from "../lib/gradeBoundaries";
import GradeGaugeSheet from "../components/custom/exams/marks-predictor/GradeGaugeSheet";
import type { EnrolledCourseItem } from "../components/custom/exams/marks-predictor/useCoursePredictionScope";

afterEach(() => cleanup());

const rows = (catI: number | null): PredictorAssessment[] => [
  { id: "t1", title: "CAT - I", maxMark: 50, weightagePercent: 15, scoredMark: catI, component: "theory" },
  { id: "t2", title: "FAT", maxMark: 100, weightagePercent: 40, scoredMark: null, component: "theory" },
];

const prediction = (catI: number | null, classStats: ClassStats | null = null) =>
  computeCoursePrediction({
    courseCode: "BCSE1001",
    courseTitle: "Problem Solving",
    courseType: "Theory Only",
    theoryAssessments: rows(catI),
    classStats,
  });

const course: EnrolledCourseItem = {
  courseCode: "BCSE1001",
  courseTitle: "Problem Solving",
  courseType: "Theory Only",
  credits: 3,
};

const renderSheet = (over: { catI?: number | null; classStats?: ClassStats | null; onOpenDetails?: () => void }) => {
  const catI = over.catI === undefined ? 40 : over.catI;
  const classStats = over.classStats ?? null;
  const result = prediction(catI, classStats);
  render(
    <GradeGaugeSheet
      course={course}
      prediction={result}
      classStats={classStats}
      onClose={() => {}}
      onOpenDetails={over.onOpenDetails ?? (() => {})}
    />,
  );
  return result;
};

describe("GradeGaugeSheet", () => {
  it("reads the mark's band in the hub and draws the class mean", () => {
    const classStats: ClassStats = { count: 50, mean: 65, sd: 8 };
    const result = renderSheet({ classStats });
    const expected = gradeAt(result.currentStandingPct, result.boundaries);

    expect(screen.getByText(`${result.currentStandingPct.toFixed(1)}%`)).toBeTruthy();
    expect(screen.getByText(`GRADE ${expected}`)).toBeTruthy();
    expect(document.querySelector("[data-gauge-mean]")).toBeTruthy();
    expect(document.querySelector("[data-gauge-needle]")).toBeTruthy();
    expect(screen.getByText("50 synced marks")).toBeTruthy();
    expect(screen.getByText("class mean 65.0%")).toBeTruthy();
  });

  it("highlights a tapped band and clears it on an outside tap", () => {
    const classStats: ClassStats = { count: 50, mean: 65, sd: 8 };
    const result = renderSheet({ classStats });
    const index = result.boundaries.findIndex((band) => band.grade === "B");
    const from = result.boundaries[index].limit;
    const to = index === 0 ? 100 : result.boundaries[index - 1].limit;

    const band = document.querySelector('[aria-label^="B grade"]');
    expect(band).toBeTruthy();
    fireEvent.click(band as Element);

    expect(screen.getByText("B grade")).toBeTruthy();
    expect(screen.getByText(new RegExp(`${from}–${to} marks`))).toBeTruthy();

    // A tap anywhere else in the sheet removes the highlight.
    fireEvent.click(screen.getByText(/Bands follow/));
    expect(screen.queryByText("B grade")).toBeNull();
    expect(screen.getByText("Tap a band for its grade range")).toBeTruthy();
  });

  it("opens the full page from its button", () => {
    const onOpenDetails = vi.fn();
    renderSheet({ onOpenDetails });
    fireEvent.click(screen.getByText("Open full details"));
    expect(onOpenDetails).toHaveBeenCalledTimes(1);
  });

  it("names absolute grading instead of class numbers on a non-curved type", () => {
    const classStats: ClassStats = { count: 40, mean: 70, sd: 9 };
    const result = computeCoursePrediction({
      courseCode: "BSTS1001",
      courseTitle: "Soft Skills",
      courseType: "Soft Skill",
      theoryAssessments: rows(40),
      classStats,
    });
    render(
      <GradeGaugeSheet
        course={{ ...course, courseCode: "BSTS1001", courseType: "Soft Skill" }}
        prediction={result}
        classStats={classStats}
        onClose={() => {}}
        onOpenDetails={() => {}}
      />,
    );
    expect(screen.getByText("Absolute grading")).toBeTruthy();
    expect(screen.queryByText(/synced marks?/)).toBeNull();
    expect(screen.queryByText(/class mean/)).toBeNull();
    expect(document.querySelector("[data-gauge-mean]")).toBeNull();
  });

  it("shows no letter or needle before anything is entered", () => {
    renderSheet({ catI: null });
    expect(screen.getByText("NO MARKS")).toBeTruthy();
    expect(document.querySelector("[data-gauge-needle]")).toBeNull();
    expect(document.querySelector("[data-gauge-mean]")).toBeNull();
    expect(screen.getByText("No class data yet")).toBeTruthy();
  });
});
