// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const predictorProps = vi.hoisted(() => ({ current: null as any }));

vi.mock("@/lib/designSystem/useDesignSystem", () => ({
  useDesignSystemId: () => "classic",
  useResolvedScreen: () => ({
    enabledFeatures: ["marks", "exam-schedule", "grade-calculator", "gpa"],
  }),
}));

vi.mock("@/components/custom/exams/MarksPredictorTab", () => ({
  default: (props: any) => {
    predictorProps.current = props;
    return (
      <div data-testid="marks-predictor">
        <span data-testid="semester-id">{String(props.semesterId)}</span>
        <span data-testid="has-grades">{String(Boolean(props.allGradesData))}</span>
      </div>
    );
  },
}));

import DashboardAcademicsFeature from "@/components/custom/dashboard/DashboardAcademicsFeature";

describe("DashboardAcademicsFeature marks predictor data contract", () => {
  it("passes published grades and the active semester to Marks Predictor", async () => {
    const allGradesData = { grades: { CH20262701: { grades: [] } } };

    render(
      <DashboardAcademicsFeature
        activeSubTab="marks-predictor"
        setActiveSubTab={vi.fn()}
        marksData={{ courses: [] }}
        marksStats={{}}
        allGradesData={allGradesData as any}
        gradesData={{}}
        attendanceData={{ semester: "CH20262701", attendance: [] } as any}
        pastSemesterData={{}}
        calendarData={{}}
        scheduleData={{}}
        settings={{ currSemesterID: "SETTINGS_SEM" } as any}
        loginToVTOP={vi.fn()}
        handleFetchGrades={vi.fn()}
        handleScheduleFetch={vi.fn()}
        courseDashboardTarget={null}
        onClearCourseTarget={vi.fn()}
      />,
    );

    expect(await screen.findByTestId("marks-predictor")).toBeTruthy();
    expect(screen.getByTestId("semester-id").textContent).toBe("CH20262701");
    expect(screen.getByTestId("has-grades").textContent).toBe("true");
    expect(predictorProps.current.allGradesData).toBe(allGradesData);
  });

  it("falls back to the selected settings semester when attendance metadata is absent", async () => {
    render(
      <DashboardAcademicsFeature
        activeSubTab="marks-predictor"
        setActiveSubTab={vi.fn()}
        marksData={{ courses: [] }}
        marksStats={{}}
        allGradesData={{ grades: {} } as any}
        gradesData={{}}
        attendanceData={{ attendance: [] } as any}
        pastSemesterData={{}}
        calendarData={{}}
        scheduleData={{}}
        settings={{ currSemesterID: "CH20252601" } as any}
        loginToVTOP={vi.fn()}
        handleFetchGrades={vi.fn()}
        handleScheduleFetch={vi.fn()}
        courseDashboardTarget={null}
        onClearCourseTarget={vi.fn()}
      />,
    );

    expect(await screen.findByTestId("marks-predictor")).toBeTruthy();
    expect(screen.getByTestId("semester-id").textContent).toBe("CH20252601");
  });
});
