"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useAtomValue } from "jotai";
import { unifiedAcademicsAtom, unifiedMarksAtom } from "@/store";
import type { NormalizedCourse } from "@/types";
import type { attendanceRes } from "@/types/data/attendance";
import type { AllGradesRes } from "@/types/data/allgrades";
import type { Settings } from "@/store/settingsAtoms";
import type { Creds } from "../exams/courseHelpers";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useDesignSystemId, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { resolveScreenViewVariant } from "@/lib/ui-engine";

interface DashboardAcademicsFeatureProps {
  activeSubTab: string;
  setActiveSubTab: (subTab: string) => void;
  marksData: object;
  marksStats: Record<string, unknown>;
  allGradesData: AllGradesRes;
  gradesData: object;
  attendanceData: attendanceRes | null;
  pastSemesterData: any;
  calendarData: any;
  scheduleData: object;
  settings: Settings;
  loginToVTOP: () => Promise<Creds>;
  handleFetchGrades: () => Promise<unknown>;
  handleScheduleFetch: () => Promise<unknown>;
  courseDashboardTarget: { courseCode: string; targetTab?: string } | null;
  onClearCourseTarget: () => void;
  resetKey?: number;
  isUniCC?: boolean;
}

function FeatureLoading() {
  return (
    <div className="min-h-40 space-y-4 p-4" role="status" aria-label="Loading academics">
      <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200 dark:bg-neutral-800" />
      <div className="h-36 w-full animate-pulse rounded-2xl bg-slate-200 dark:bg-neutral-800" />
    </div>
  );
}

const CourseDashboard = dynamic(() => import("../exams/CourseDashboard"), { loading: FeatureLoading });
const GradeInsights = dynamic(() => import("../exams/GradeInsights"), { loading: FeatureLoading });
const GradeInsightsNeo = dynamic(() => import("../exams/GradeInsightsNeo"), { loading: FeatureLoading });
const MarksHistoryTab = dynamic(() => import("../exams/MarksHistoryTab"), { loading: FeatureLoading });
const CurriculumPage = dynamic(() => import("../exams/CurriculumPage"), { loading: FeatureLoading });
const CurriculumPageNeo = dynamic(() => import("../exams/CurriculumPageNeo"), { loading: FeatureLoading });
const ExamSchedule = dynamic(() => import("../exams/ScheduleDisplay"), { loading: FeatureLoading });
const ExamScheduleNeo = dynamic(() => import("../exams/ScheduleDisplayNeo"), { loading: FeatureLoading });
const MarksPredictorTab = dynamic(() => import("../exams/MarksPredictorTab"), { loading: FeatureLoading });
const UniCCMarksView = dynamic(() => import("../exams/UniCCMarksView"), { loading: FeatureLoading });
const UniCCScheduleView = dynamic(() => import("../exams/UniCCScheduleView"), { loading: FeatureLoading });
const UniCCGradesView = dynamic(() => import("../exams/UniCCGradesView"), { loading: FeatureLoading });

/** Academic subpages and their feature-specific navigation/data contract. */
export default function DashboardAcademicsFeature({
  activeSubTab,
  setActiveSubTab,
  marksData,
  marksStats,
  allGradesData,
  gradesData,
  attendanceData,
  pastSemesterData,
  calendarData,
  scheduleData,
  settings,
  loginToVTOP,
  handleFetchGrades,
  handleScheduleFetch,
  courseDashboardTarget,
  onClearCourseTarget,
  resetKey,
  isUniCC,
}: DashboardAcademicsFeatureProps) {
  const designSystemId = useDesignSystemId();
  const isNeo = designSystemId === "neobrutalism";
  const GradeInsightsActive = isNeo ? GradeInsightsNeo : GradeInsights;
  const CurriculumPageActive = isNeo ? CurriculumPageNeo : CurriculumPage;
  const ExamScheduleActive = isNeo ? ExamScheduleNeo : ExamSchedule;
  const useUniCCMarks = isUniCC ?? resolveScreenViewVariant("exams", "view.marks", designSystemId) === "unicc";
  const useUniCCSchedule =
    isUniCC ?? resolveScreenViewVariant("exams", "view.exam-schedule", designSystemId) === "unicc";
  const useUniCCGrades = isUniCC ?? resolveScreenViewVariant("exams", "view.grades", designSystemId) === "unicc";
  const showUniCCExamsBar = useUniCCMarks || useUniCCSchedule || useUniCCGrades;
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const unifiedMarks = useAtomValue(unifiedMarksAtom);
  void unifiedMarks;
  const effectiveAttendance: NormalizedCourse[] | undefined =
    (attendanceData?.attendance as unknown as NormalizedCourse[]) ??
    (unifiedAcademics.courses.length > 0 ? unifiedAcademics.courses : undefined);

  const examsScreen = useResolvedScreen("exams");
  const marksEnabled = examsScreen?.enabledFeatures.includes("marks") ?? true;
  const examScheduleEnabled = examsScreen?.enabledFeatures.includes("exam-schedule") ?? true;
  const gradeCalculatorEnabled = examsScreen?.enabledFeatures.includes("grade-calculator") ?? true;
  const gpaEnabled = examsScreen?.enabledFeatures.includes("gpa") ?? true;

  useEffect(() => {
    if (!marksEnabled && activeSubTab === "grades") {
      setActiveSubTab("overview");
    }
    if (!examScheduleEnabled && activeSubTab === "schedule") {
      setActiveSubTab("overview");
    }
    if (!gradeCalculatorEnabled && activeSubTab === "marks-predictor") {
      setActiveSubTab("overview");
    }
    if (!gpaEnabled && (activeSubTab === "curriculum" || activeSubTab === "cgpa-predictor")) {
      setActiveSubTab("overview");
    }
  }, [marksEnabled, examScheduleEnabled, gradeCalculatorEnabled, gpaEnabled, activeSubTab, setActiveSubTab]);

  const isMarksTab =
    activeSubTab === "courses-simplified" ||
    activeSubTab === "simplified-academics" ||
    activeSubTab === "overview" ||
    activeSubTab === "course-dashboard" ||
    activeSubTab === "marks-predictor";
  const isScheduleTab = activeSubTab === "schedule";
  const isGradesTab =
    activeSubTab === "grades" ||
    activeSubTab === "grade-insights" ||
    activeSubTab === "curriculum" ||
    activeSubTab === "cgpa-predictor";

  return (
    <ScreenFrame screenId="exams">
      <div className="animate-fadeIn space-y-4">
        {showUniCCExamsBar && (
          <div
            className="flex w-full overflow-hidden rounded-lg border border-border-muted"
            role="tablist"
            aria-label="Exams views"
          >
            {(
              [
                { id: "courses-simplified", label: "Marks", active: isMarksTab },
                { id: "schedule", label: "Schedule", active: isScheduleTab },
                { id: "grades", label: "Grades", active: isGradesTab },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.active}
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex-1 py-2 text-sm font-medium transition-colors ${
                  tab.active
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {(activeSubTab === "courses-simplified" ||
          activeSubTab === "simplified-academics" ||
          activeSubTab === "overview" ||
          activeSubTab === "course-dashboard") &&
          (useUniCCMarks ? (
            <UniCCMarksView marksData={marksData} />
          ) : (
            <CourseDashboard
              marksData={marksData}
              allGradesData={allGradesData}
              pastSemesterData={pastSemesterData}
              attendanceData={attendanceData}
              loginToVTOP={loginToVTOP}
              setActiveSubTab={setActiveSubTab}
              calendars={calendarData?.calendars}
              decimalValues={settings.decimalValues}
              isDayscholarWithBus={settings.isDayscholarWithBus}
              targetCourseCode={courseDashboardTarget?.courseCode}
              targetTab={courseDashboardTarget?.targetTab}
              onClearTarget={onClearCourseTarget}
              resetKey={resetKey}
            />
          ))}

        {activeSubTab === "grade-insights" && (
          <GradeInsightsActive data={allGradesData} onBack={() => setActiveSubTab("grades")} />
        )}

        {marksEnabled &&
          activeSubTab === "grades" &&
          (useUniCCGrades ? (
            <UniCCGradesView
              data={allGradesData}
              handleFetchGrades={handleFetchGrades}
              onOpenPredictor={() => setActiveSubTab("cgpa-predictor")}
            />
          ) : (
            <MarksHistoryTab
              data={allGradesData}
              marksData={marksData}
              gradesData={gradesData}
              pastSemesters={pastSemesterData}
              onRefresh={handleFetchGrades}
              onBack={() => setActiveSubTab("overview")}
            />
          ))}

        {gpaEnabled && (activeSubTab === "curriculum" || activeSubTab === "cgpa-predictor") && (
          <CurriculumPageActive
            marksData={marksData}
            allGradesData={allGradesData}
            gradesData={gradesData}
            attendance={effectiveAttendance}
            handleFetchGrades={handleFetchGrades}
            setActiveSubTab={setActiveSubTab}
            loginToVTOP={loginToVTOP}
            initialScreen={activeSubTab === "cgpa-predictor" ? "planner" : undefined}
          />
        )}

        {examScheduleEnabled &&
          activeSubTab === "schedule" &&
          (useUniCCSchedule ? (
            <UniCCScheduleView data={scheduleData} handleScheduleFetch={handleScheduleFetch} />
          ) : (
            <ExamScheduleActive
              data={scheduleData}
              handleScheduleFetch={handleScheduleFetch}
              onBack={() => setActiveSubTab("courses-simplified")}
            />
          ))}

        {gradeCalculatorEnabled && activeSubTab === "marks-predictor" && (
          <MarksPredictorTab
            marksData={marksData}
            marksStats={marksStats}
            attendance={effectiveAttendance}
            allGradesData={allGradesData}
            semesterId={attendanceData?.semester || attendanceData?.semesterId || settings.currSemesterID}
            setActiveSubTab={setActiveSubTab}
          />
        )}
      </div>
    </ScreenFrame>
  );
}
