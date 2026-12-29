"use client";

import ToolsHub from "./ToolsHub";
import { useEffect, useMemo, useState } from "react";
import { useAtom, useSetAtom } from "jotai";
import { activeTabAtom, predictorStartCourseAtom } from "@/store/uiAtoms";
import FreeClassroomsTab from "../exams/FreeClassroomsTab";
import FFCSTimetableTab from "../exams/FFCSTimetableTab";
import SocialTab from "../social/SocialTab";
import CabShareTab from "../hostel/CabShare/CabShareTab";
import QBankSubpage from "../qbank/QBankSubpage";
import OverallAttendancePredictor from "../attendance/OverallAttendancePredictor";
import { buildAttendanceDayCardsMap } from "@/lib/attendanceTimetable";
import { buildMilestoneDates } from "@/lib/milestoneDates";
import MarksPredictorTab from "../exams/MarksPredictorTab";
import TasksTab from "../tasks/TasksTab";

/** Old Faculty Explorer links open the merged Faculty page. */
function FacultyExplorerRedirect() {
  const setActiveTab = useSetAtom(activeTabAtom);
  useEffect(() => {
    setActiveTab("faculty-schedule");
  }, [setActiveTab]);
  return null;
}

interface ToolsTabProps {
  marksData: any;
  marksStats?: Record<string, any>;
  allGradesData?: any;
  attendanceData?: any;
  loginToVTOP?: any;
  IDs?: any;
  activeToolsSubTab: string;
  setActiveToolsSubTab: (subTab: string) => void;
  setActiveTab?: (tab: string) => void;
  /**
   * Main's history-aware back. Required by any page here that should consume a
   * history entry rather than push one — see the note on the predictor below.
   */
  onSystemBack?: () => void;
  /** Raw `/api/calendar` payload, for the surfaces that read milestone dates. */
  calendarData?: any;
  decimalValues?: boolean;
  isDayscholarWithBus?: boolean;
  /**
   * The shell's reload action, forwarded to the semester picker in Free
   * Classrooms so a switch triggers a full sync. Optional: without it the tab
   * falls back to relabeling only.
   */
  handleReloadRequest?: (semesterId?: string, modeId?: string) => Promise<void>;
}

export default function ToolsTab({
  marksData,
  marksStats,
  allGradesData,
  attendanceData,
  loginToVTOP,
  IDs,
  activeToolsSubTab,
  setActiveToolsSubTab,
  setActiveTab,
  onSystemBack,
  calendarData,
  decimalValues,
  isDayscholarWithBus,
  handleReloadRequest,
}: ToolsTabProps) {
  // Opened on one course (exam week's "Marks needed"): read once, then cleared
  // so the predictor's own back button returns to its list.
  const [predictorStartRaw, setPredictorStart] = useAtom(predictorStartCourseAtom);
  const [predictorStart] = useState(predictorStartRaw);
  useEffect(() => {
    if (predictorStartRaw) setPredictorStart(null);
  }, [predictorStartRaw, setPredictorStart]);
  // The predictor's milestone dates and day-card map are the expensive part of
  // that screen; memoise them and keep them out of the eager path.
  const predictorBundle = useMemo(() => {
    if (activeToolsSubTab !== "attendance-predictor") return null;
    const { results, impDates } = buildMilestoneDates(calendarData);
    return {
      results,
      impDates,
      dayCardsMap: buildAttendanceDayCardsMap(
        attendanceData?.attendance || [],
        undefined,
        (typeof window !== "undefined" ? localStorage.getItem("saturday_timetable_override") : null) || "SAT",
      ),
    };
  }, [activeToolsSubTab, calendarData, attendanceData]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 md:pb-8">
      {/* Main View Router */}
      <div>
        {activeToolsSubTab === "overview" && (
          <ToolsHub setActiveToolsSubTab={setActiveToolsSubTab} setActiveTab={setActiveTab} />
        )}

        {activeToolsSubTab === "qbank" && (
          <QBankSubpage
            allGradesData={allGradesData}
            marksData={marksData}
            username={IDs?.VtopUsername}
            setActiveSubTab={setActiveToolsSubTab}
          />
        )}

        {/* Faculty Explorer merged into the Faculty page (owner); old links land there. */}
        {activeToolsSubTab === "faculty-info" && <FacultyExplorerRedirect />}

        {activeToolsSubTab === "marks-predictor" && (
          <div>
            <MarksPredictorTab
              key={predictorStart ?? "list"}
              initialCourseCode={predictorStart ?? undefined}
              marksData={marksData}
              marksStats={marksStats}
              attendance={attendanceData?.attendance}
              allGradesData={allGradesData}
              semesterId={attendanceData?.semester || attendanceData?.semesterId}
              setActiveSubTab={setActiveToolsSubTab}
            />
          </div>
        )}

        {activeToolsSubTab === "social" && (
          <div>
            <SocialTab attendanceData={attendanceData} isDemo={IDs?.VtopUsername === "demo"} />
          </div>
        )}

        {activeToolsSubTab === "cabshare" && (
          <div>
            <CabShareTab onBack={() => setActiveToolsSubTab("overview")} />
          </div>
        )}

        {activeToolsSubTab === "free-class" && (
          <div>
            <FreeClassroomsTab
              onBack={() => setActiveToolsSubTab("overview")}
              handleReloadRequest={handleReloadRequest}
            />
          </div>
        )}

        {activeToolsSubTab === "attendance-predictor" && predictorBundle && (
          <div>
            <OverallAttendancePredictor
              attendanceData={attendanceData?.attendance || []}
              analyzeCalendars={predictorBundle.results}
              dayCardsMap={predictorBundle.dayCardsMap}
              impDates={predictorBundle.impDates}
              isDayscholarWithBus={isDayscholarWithBus}
              decimalValues={decimalValues}
              onBack={onSystemBack ?? (() => setActiveToolsSubTab("overview"))}
            />
          </div>
        )}

        {activeToolsSubTab === "ffcs" && (
          <div>
            <FFCSTimetableTab />
          </div>
        )}

        {activeToolsSubTab === "tasks" && (
          <div>
            <TasksTab onBack={() => setActiveToolsSubTab("overview")} />
          </div>
        )}
      </div>
    </div>
  );
}
