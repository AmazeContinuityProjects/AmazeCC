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
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";

const CircularsTab = dynamic(() => import("../exams/CircularsTab"));
const OverallAttendancePredictor = dynamic(() => import("../attendance/OverallAttendancePredictor"));
const ODTrackerSubpage = dynamic(() => import("../attendance/ODTrackerSubpage"));
const UniCCAttendanceClassesView = dynamic(() => import("../attendance/UniCCAttendanceClassesView"));
const TimetableGrid = dynamic(() => import("../attendance/TimetableGrid"));

type UniCCAttendanceView = "classes" | "calendar" | "timetable";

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
  isUniCC = false,
}: DashboardAttendanceFeatureProps) {
  const [uniCCView, setUniCCView] = useState<UniCCAttendanceView>("classes");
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
        {calendarEnabled && activeSubTab === "calendar" && isUniCC && (
          <div className="space-y-4">
            <div
              className="flex w-full overflow-hidden rounded-lg border border-border-muted"
              role="tablist"
              aria-label="Attendance views"
            >
              {(
                [
                  { id: "classes", label: "Classes" },
                  { id: "calendar", label: "Calendar" },
                  { id: "timetable", label: "Timetable" },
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
              />
            )}

            {uniCCView === "calendar" && (
              <CalendarSubpage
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

            {uniCCView === "timetable" && (
              <div className="rounded-xl border border-border-muted bg-surface p-3 sm:p-4">
                <TimetableGrid attendance={attendance} />
              </div>
            )}
          </div>
        )}

        {calendarEnabled && activeSubTab === "calendar" && !isUniCC && (
          <CalendarSubpage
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
          <CircularsTab loginToVTOP={loginToVTOP} onBack={() => setActiveSubTab("calendar")} />
        )}

        {activeSubTab === "predictor" && predictorBundle && (
          <OverallAttendancePredictor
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
          <ODTrackerSubpage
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
