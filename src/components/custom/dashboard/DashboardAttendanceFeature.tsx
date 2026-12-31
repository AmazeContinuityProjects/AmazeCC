"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useAtomValue } from "jotai";
import { unifiedAcademicsAtom, unifiedIdentityAtom } from "@/store";
import type { NormalizedCourse } from "@/types";
import type { attendanceRes, ODListItem } from "@/types/data/attendance";
import type { AllGradesRes } from "@/types/data/allgrades";
import type { Credentials } from "@/store/authAtoms";
import type { Settings } from "@/store/settingsAtoms";
import type { Creds } from "../exams/courseHelpers";
import { buildAttendanceDayCardsMap } from "@/lib/attendanceTimetable";
import { buildMilestoneDates } from "@/lib/milestoneDates";

interface DashboardAttendanceFeatureProps {
  activeSubTab: string;
  setActiveSubTab: (subTab: string) => void;
  attendanceData: attendanceRes | null;
  calendarData: any;
  scheduleData: object;
  moodleData: any[];
  IDs: Credentials;
  settings: Settings;
  ODhoursData: ODListItem[];
  ODhoursIsOpen: boolean;
  setODhoursIsOpen: (isOpen: boolean) => void;
  setIsSubpageOpen: (isOpen: boolean) => void;
  allGradesData: AllGradesRes;
  handleCalendarFetch: (calendarType?: string) => Promise<void>;
  handleFetchMoodle: (username?: string, password?: string) => Promise<void>;
  setActiveTab: (tab: string) => void;
  onOpenCourse: (courseCode: string) => void;
  onSystemBack: () => void;
  loginToVTOP: () => Promise<Creds>;
  resetKey: number;
  isUniCC?: boolean;
}

import CalendarSubpage from "../attendance/CalendarSubpage";
import CalendarSubpageNeo from "../attendance/CalendarSubpageNeo";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useDesignSystemId, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { resolveScreenViewVariant } from "@/lib/ui-engine";

const CircularsTab = dynamic(() => import("../exams/CircularsTab"));
const CircularsTabNeo = dynamic(() => import("../exams/CircularsTabNeo"));
const OverallAttendancePredictor = dynamic(() => import("../attendance/OverallAttendancePredictor"));
const OverallAttendancePredictorNeo = dynamic(() => import("../attendance/OverallAttendancePredictorNeo"));
const ODTrackerSubpage = dynamic(() => import("../attendance/ODTrackerSubpage"));
const ODTrackerSubpageNeo = dynamic(() => import("../attendance/ODTrackerSubpageNeo"));
const UniCCAttendanceClassesView = dynamic(() => import("../attendance/UniCCAttendanceClassesView"));

type UniCCAttendanceView = "classes" | "calendar";

/** Attendance, calendar, predictor, circulars, and OD screens (screen-definition driven). */
export default function DashboardAttendanceFeature({
  activeSubTab,
  setActiveSubTab,
  attendanceData,
  calendarData,
  scheduleData,
  moodleData,
  IDs,
  settings,
  ODhoursData,
  ODhoursIsOpen,
  setODhoursIsOpen,
  setIsSubpageOpen,
  allGradesData,
  handleCalendarFetch,
  handleFetchMoodle,
  setActiveTab,
  onOpenCourse,
  onSystemBack,
  loginToVTOP,
  resetKey,
  isUniCC,
}: DashboardAttendanceFeatureProps) {
  const [uniCCView, setUniCCView] = useState<UniCCAttendanceView>("classes");
  const designSystemId = useDesignSystemId();
  const isNeo = designSystemId === "neobrutalism";
  const CalendarSubpageActive = isNeo ? CalendarSubpageNeo : CalendarSubpage;
  const PredictorActive = isNeo ? OverallAttendancePredictorNeo : OverallAttendancePredictor;
  const CircularsTabActive = isNeo ? CircularsTabNeo : CircularsTab;
  const ODTrackerActive = isNeo ? ODTrackerSubpageNeo : ODTrackerSubpage;
  const useUniCCAttendanceView =
    isUniCC ?? resolveScreenViewVariant("attendance", "view.attendance-classes", designSystemId) === "unicc";
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const unifiedIdentity = useAtomValue(unifiedIdentityAtom);
  const attendance: NormalizedCourse[] | any[] =
    attendanceData?.attendance ??
    (unifiedAcademics.courses.length > 0 ? (unifiedAcademics.courses as NormalizedCourse[]) : []);

  const attendanceScreen = useResolvedScreen("attendance");
  const odTrackerEnabled = attendanceScreen?.enabledFeatures.includes("od-tracker") ?? true;
  const calendarEnabled = attendanceScreen?.enabledFeatures.includes("calendar") ?? true;
  const dayDetailEnabled = attendanceScreen?.enabledFeatures.includes("day-detail") ?? true;

  useEffect(() => {
    if (!odTrackerEnabled && activeSubTab === "od") {
      setActiveSubTab("calendar");
    }
    if (!calendarEnabled && activeSubTab === "calendar") {
      setActiveSubTab("predictor");
    }
  }, [odTrackerEnabled, calendarEnabled, activeSubTab, setActiveSubTab]);

  // The predictor screen is the expensive mount: milestone dates over the whole
  // semester plus a day-card map. Memoise so an unrelated re-render of this
  // feature does not rebuild them, and keep them out of the eager path until
  // the predictor is actually open.
  const predictorBundle = useMemo(() => {
    if (activeSubTab !== "predictor") return null;
    const { results, impDates } = buildMilestoneDates(calendarData);
    return {
      results,
      impDates,
      dayCardsMap: buildAttendanceDayCardsMap(
        attendance,
        undefined,
        unifiedAcademics.saturdayOverride ||
          (typeof window !== "undefined" ? localStorage.getItem("saturday_timetable_override") : null) ||
          "SAT",
      ),
    };
  }, [activeSubTab, calendarData, attendance, unifiedAcademics.saturdayOverride]);

  return (
    <ScreenFrame screenId="attendance">
      <div>
        {calendarEnabled && activeSubTab === "calendar" && useUniCCAttendanceView && (
          <div className="space-y-4">
            <div
              className="flex w-full overflow-hidden rounded-lg border border-border-muted"
              role="tablist"
              aria-label="Attendance views"
            >
              {(
                [
                  { id: "classes", label: "Attendance" },
                  { id: "calendar", label: "Calendar" },
                ] as const
              ).map((tab) => {
                const active = uniCCView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setUniCCView(tab.id)}
                    className={`flex-1 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {uniCCView === "classes" && (
              <UniCCAttendanceClassesView
                attendance={attendance}
                targetAttendance={settings.targetAttendance}
                decimalValues={settings.decimalValues}
                saturdayOverride={unifiedAcademics.saturdayOverride}
                onOpenCourse={onOpenCourse}
                onOpenPredictor={() => setActiveSubTab("predictor")}
              />
            )}

            {uniCCView === "calendar" && (
              <CalendarSubpageActive
                calendars={calendarData?.calendars}
                calendarType={settings.calendarType}
                handleCalendarFetch={handleCalendarFetch}
                moodleData={moodleData}
                scheduleData={scheduleData}
                attendanceData={attendanceData}
                ODhoursData={ODhoursData}
                handleFetchMoodle={handleFetchMoodle}
                IDs={IDs?.VtopUsername ? IDs : { ...IDs, VtopUsername: unifiedIdentity.regNumber }}
                currSemesterID={settings.currSemesterID}
                targetAttendance={settings.targetAttendance}
                onOpenCirculars={() => setActiveSubTab("circulars")}
                onOpenCourse={onOpenCourse}
                onBack={onSystemBack}
                dayDetailEnabled={dayDetailEnabled}
              />
            )}
          </div>
        )}

        {calendarEnabled && activeSubTab === "calendar" && !useUniCCAttendanceView && (
          <CalendarSubpageActive
            calendars={calendarData?.calendars}
            calendarType={settings.calendarType}
            handleCalendarFetch={handleCalendarFetch}
            moodleData={moodleData}
            scheduleData={scheduleData}
            attendanceData={attendanceData}
            ODhoursData={ODhoursData}
            handleFetchMoodle={handleFetchMoodle}
            IDs={IDs?.VtopUsername ? IDs : { ...IDs, VtopUsername: unifiedIdentity.regNumber }}
            currSemesterID={settings.currSemesterID}
            targetAttendance={settings.targetAttendance}
            onOpenCirculars={() => setActiveSubTab("circulars")}
            onOpenCourse={onOpenCourse}
            onBack={onSystemBack}
            dayDetailEnabled={dayDetailEnabled}
          />
        )}

        {activeSubTab === "circulars" && (
          <CircularsTabActive loginToVTOP={loginToVTOP} onBack={() => setActiveSubTab("calendar")} />
        )}

        {activeSubTab === "predictor" && predictorBundle && (
          <PredictorActive
            attendanceData={attendance}
            analyzeCalendars={predictorBundle.results}
            dayCardsMap={predictorBundle.dayCardsMap}
            impDates={predictorBundle.impDates}
            isDayscholarWithBus={settings.isDayscholarWithBus}
            decimalValues={settings.decimalValues}
            onBack={onSystemBack}
          />
        )}

        {odTrackerEnabled && activeSubTab === "od" && (
          <ODTrackerActive
            ODhoursData={ODhoursData}
            attendanceData={attendance}
            onBack={onSystemBack}
            currSemesterID={settings.currSemesterID}
            allGradesData={allGradesData}
          />
        )}
      </div>
    </ScreenFrame>
  );
}
