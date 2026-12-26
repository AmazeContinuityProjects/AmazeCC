"use client";
import NavigationTabs from "./header/NavigationTabs";
import { useEdgeSwipeBack } from "@/lib/useEdgeSwipeBack";
import { useState, useEffect, useCallback, memo } from "react";
import { useAtom } from "jotai";
import {
  attendanceDataAtom,
  attendancePercentageAtom,
  calendarDataAtom,
  credentialsAtom,
  gradesDataAtom,
  gradesDisplayIsOpenAtom,
  hostelDataAtom,
  marksDataAtom,
  marksStatsAtom,
  moodleDataAtom,
  odHoursDataAtom,
  odHoursIsOpenAtom,
  registeredEventsAtom,
  scheduleDataAtom,
  settingsAtom,
  isReloadingAtom,
  unifiedIdentityAtom,
  unifiedAcademicsAtom,
  unifiedMarksAtom,
} from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";

import { useDashboardWelcomeState } from "./dashboard/useDashboardWelcomeState";
import { DashboardRoute, useDashboardNavigator } from "./dashboard/DashboardNavigator";
import { useDashboardDataActions } from "./dashboard/useDashboardDataActions";
import { useDashboardTransportState } from "./dashboard/useDashboardTransportState";
import { broadcastGlobalSemesterChange, mapToFinalSemesterId } from "@/lib/ffcsReports";
import { PageSkeleton } from "./shared/primitives/PageSkeleton";
// Home is the first surface every signed-in visit lands on. Keeping it out of
// a dynamic chunk means cached attendance/timetable can paint on frame one;
// every other feature stays lazy and only loads when its tab is selected.
import DashboardHomeFeature from "./dashboard/DashboardHomeFeature";

function FeatureLoading() {
  return <PageSkeleton label="Loading section" />;
}

// Keep the app chrome in the dashboard chunk; feature screens are fetched only
// when their tab/subtab is selected. This keeps a signed-in home visit from
// paying the parse/execute cost for every other product area up front.
const GradesModal = dynamic(() => import("./exams/GradesModal"), { loading: FeatureLoading });
const DashboardAttendanceFeature = dynamic(() => import("./dashboard/DashboardAttendanceFeature"), {
  loading: FeatureLoading,
});
const DashboardAcademicsFeature = dynamic(() => import("./dashboard/DashboardAcademicsFeature"), {
  loading: FeatureLoading,
});
const AmazeOnboardingFlow = dynamic(() => import("./onboarding/AmazeOnboardingFlow"), { loading: FeatureLoading });
const DashboardToolsFeature = dynamic(() => import("./dashboard/DashboardToolsFeature"), { loading: FeatureLoading });
const DashboardHostelFeature = dynamic(() => import("./dashboard/DashboardHostelFeature"), { loading: FeatureLoading });
const DashboardProfileFeature = dynamic(() => import("./dashboard/DashboardProfileFeature"), {
  loading: FeatureLoading,
});
const DashboardUtilityRoutes = dynamic(() => import("./dashboard/DashboardUtilityRoutes"), { loading: FeatureLoading });
const FresherWelcomePage = dynamic(() => import("./FresherWelcomePage"), { loading: FeatureLoading });
const FeedbackStatusModal = dynamic(() => import("./profile/FeedbackStatusModal"));

function DashboardContent({
  demoMode = false,
  handleLogOutRequest,
  handleReloadRequest,
  loginToVTOP,
  handleLogin,
  onOpenCommandPalette,
  onOpenShortcutsHelp,
  onSystemBack,
  onCollapseScreenChange,
  onRunSyncMode,
}) {
  const [IDs, setIDs] = useAtom(credentialsAtom);
  const [attendanceData] = useAtom(attendanceDataAtom);
  const [attendancePercentage] = useAtom(attendancePercentageAtom);
  const [marksData] = useAtom(marksDataAtom);
  const [marksStats] = useAtom(marksStatsAtom);
  const [GradesData] = useAtom(gradesDataAtom);
  const [ScheduleData] = useAtom(scheduleDataAtom);
  const [hostelData] = useAtom(hostelDataAtom);
  const [calendarData] = useAtom(calendarDataAtom);
  const [moodleData] = useAtom(moodleDataAtom);
  const [registeredEvents, setRegisteredEvents] = useAtom(registeredEventsAtom);
  const [settings, setSettings] = useAtom(settingsAtom);
  const [ODhoursData] = useAtom(odHoursDataAtom);
  const [ODhoursIsOpen, setODhoursIsOpen] = useAtom(odHoursIsOpenAtom);
  const [GradesDisplayIsOpen, setGradesDisplayIsOpen] = useAtom(gradesDisplayIsOpenAtom);
  const [, setIsReloading] = useAtom(isReloadingAtom);
  const [unifiedIdentity] = useAtom<UnifiedUserIdentity>(unifiedIdentityAtom);
  const [unifiedAcademics] = useAtom(unifiedAcademicsAtom);
  const [unifiedMarks] = useAtom(unifiedMarksAtom);
  void unifiedMarks;
  const {
    allGradesData,
    pastSemesterData,
    handleAllGradesFetch,
    handleCalendarFetch,
    handleFetchGrades,
    handleFetchSchedule,
    handleHostelDetailsFetch,
    handleFetchMoodle,
  } = useDashboardDataActions();
  const {
    dayscholarBuses,
    transportBuses,
    transportData,
    transportLoading,
    transportBusesLoading,
    refreshTransportBuses,
  } = useDashboardTransportState();
  const {
    courseDashboardTarget,
    setCourseDashboardTarget,
    activePageResetKey,
    selectTab,
    activeTab,
    setActiveTab,
    activeSubTab,
    setActiveSubTab,
    activeAttendanceSubTab,
    setActiveAttendanceSubTab,
    activeToolsSubTab,
    setActiveToolsSubTab,
    activeDayscholarSubTab,
    setActiveDayscholarSubTab,
    activeMoreSubTab,
    setActiveMoreSubTab,
    activeProfileSubTab,
    setActiveProfileSubTab,
    hostelActiveSubTab: HostelActiveSubTab,
    setHostelActiveSubTab,
  } = useDashboardNavigator();
  const {
    showFresherWelcome,
    setShowFresherWelcome,
    fresherEptData,
    fresherAckData,
    fresherResources,
    showInterfaceOnboarding,
    setShowInterfaceOnboarding,
  } = useDashboardWelcomeState({
    demoMode,
    interfaceChosen: settings?.interfaceChosen,
    regNumber: unifiedIdentity.regNumber || IDs?.VtopUsername || "",
  });

  const [isSubpageOpen, setIsSubpageOpen] = useState(false);
  const [showFeedbackStatus, setShowFeedbackStatus] = useState(false);
  const [ffcsFeedback, setFfcsFeedback] = useState<any>(null);

  // Stable identities for the callbacks handed to the memoized shell and the
  // lazy feature screens. Inline arrows here were recreated on every render,
  // which defeated memo even when nothing the student sees had changed.
  const dismissFresherWelcome = useCallback(() => {
    localStorage.setItem("fresherWelcomeDismissed", "true");
    setShowFresherWelcome(false);
  }, [setShowFresherWelcome]);

  const completeInterfaceOnboarding = useCallback(() => {
    setShowInterfaceOnboarding(false);
  }, [setShowInterfaceOnboarding]);

  const changeCurrSemester = useCallback(
    (val: string) => {
      setSettings((prev) => ({ ...prev, currSemesterID: val }));
      const mapped = mapToFinalSemesterId(val);
      if (mapped) broadcastGlobalSemesterChange(mapped);
    },
    [setSettings],
  );

  const changePassword = useCallback(
    (val: string[]) => {
      setIDs((prev) => ({ ...prev, VtopUsername: val[0], VtopPassword: val[1] }));
      localStorage.setItem("IDs", JSON.stringify({ ...IDs, VtopUsername: val[0], VtopPassword: val[1] }));
    },
    [IDs, setIDs],
  );

  const openFeedbackStatus = useCallback(() => setShowFeedbackStatus(true), []);

  const openCourse = useCallback(
    (courseCode: string) => {
      setCourseDashboardTarget({ courseCode, targetTab: "overview" });
      setActiveTab("academics");
      setActiveSubTab("course-dashboard");
    },
    [setCourseDashboardTarget, setActiveTab, setActiveSubTab],
  );

  const clearCourseTarget = useCallback(() => setCourseDashboardTarget(null), [setCourseDashboardTarget]);

  // Grades + feedback dialogs register themselves for system back via
  // BottomSheet; nothing to do here.

  const [profileData, setProfileData] = useState<any>(null);
  useEffect(() => {
    try {
      const stored = localStorage.getItem("profile");
      if (stored) setProfileData(JSON.parse(stored));
    } catch (e) {}
    try {
      const cachedFeedback = localStorage.getItem("cache_ffcs_feedback");
      if (cachedFeedback) setFfcsFeedback(JSON.parse(cachedFeedback));
    } catch (e) {}
  }, []);

  // /api/ffcs is only reached from explicit user actions (a manual sync, the
  // feedback/registration modals). The feedback badge reads whatever those
  // runs cached into `cache_ffcs_feedback` — fetching on mount costs a VTOP
  // round trip (or a captcha login) per app start just to paint a stat.

  useEdgeSwipeBack();

  if (showFresherWelcome) {
    return (
      <FresherWelcomePage
        onDismiss={dismissFresherWelcome}
        username={unifiedIdentity.regNumber || IDs?.VtopUsername || ""}
        friendlyName={unifiedIdentity.friendlyName || settings?.friendlyName || ""}
        eptData={fresherEptData}
        acknowledgementData={fresherAckData}
        resources={fresherResources}
      />
    );
  }

  if (showInterfaceOnboarding) {
    return (
      <AmazeOnboardingFlow
        initialStep={1}
        isStandaloneInterfacePicker={true}
        settings={settings}
        setSettings={setSettings}
        username={unifiedIdentity.regNumber || IDs?.VtopUsername}
        onComplete={completeInterfaceOnboarding}
        attendanceData={attendanceData}
        marksData={marksData}
        hostelData={hostelData}
        registeredEvents={registeredEvents}
        moodleData={moodleData}
        IDs={IDs}
        profileData={profileData || unifiedIdentity}
        ODhoursData={ODhoursData}
        calendarData={calendarData}
        ScheduleData={ScheduleData}
        setGradesDisplayIsOpen={setGradesDisplayIsOpen}
        setODhoursIsOpen={setODhoursIsOpen}
        handleReloadRequest={handleReloadRequest}
        onOpenCommandPalette={onOpenCommandPalette}
      />
    );
  }

  return (
    <div className="dashboard-shell w-full max-w-[448px] md:max-w-full mx-auto overflow-visible">
      {/* Keyboard users: jump past the sidebar's ~10 controls to the page.
          Hidden until focused (R11). */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-[10px] focus:border-2 focus:border-border-ink focus:bg-ochre focus:px-4 focus:py-2 focus:font-mono focus:text-sm focus:font-bold focus:uppercase focus:text-obsidian focus:shadow-brutal-sm"
      >
        Skip to content
      </a>
      <NavigationTabs
        activeTab={activeTab}
        onCollapseScreenChange={onCollapseScreenChange}
        setActiveTab={selectTab}
        handleLogOutRequest={handleLogOutRequest}
        handleReloadRequest={handleReloadRequest}
        currSemesterID={settings.currSemesterID}
        setCurrSemesterID={changeCurrSemester}
        handleLogin={handleLogin}
        setIsReloading={setIsReloading}
        username={unifiedIdentity.regNumber || IDs.VtopUsername}
        password={IDs.VtopPassword}
        setPassword={changePassword}
        settings={settings}
        setSettings={setSettings}
        attendancePercentage={attendancePercentage}
        marksData={marksData}
        ODhoursData={ODhoursData}
        setODhoursIsOpen={setODhoursIsOpen}
        feedbackStatus={ffcsFeedback}
        setGradesDisplayIsOpen={setGradesDisplayIsOpen}
        activeAttendanceSubTab={activeAttendanceSubTab}
        setActiveAttendanceSubTab={setActiveAttendanceSubTab}
        activeToolsSubTab={activeToolsSubTab}
        setActiveToolsSubTab={setActiveToolsSubTab}
        activeSubTab={activeSubTab}
        setActiveSubTab={setActiveSubTab}
        HostelActiveSubTab={HostelActiveSubTab}
        setHostelActiveSubTab={setHostelActiveSubTab}
        activeDayscholarSubTab={activeDayscholarSubTab}
        setActiveDayscholarSubTab={setActiveDayscholarSubTab}
        activeMoreSubTab={activeMoreSubTab}
        setActiveMoreSubTab={setActiveMoreSubTab}
        activeProfileSubTab={activeProfileSubTab}
        setActiveProfileSubTab={setActiveProfileSubTab}
        onOpenFeedbackStatus={openFeedbackStatus}
        onOpenCommandPalette={onOpenCommandPalette}
      />

      <div
        id="main-content"
        tabIndex={-1}
        className={`dashboard-content relative bg-background min-h-[100dvh] text-text-primary transition-[padding] duration-300 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-0 ${settings.isSidebarCollapsed ? "md:pl-[72px]" : "md:pl-[72px] lg:pl-[280px]"} w-full overflow-x-clip`}
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <AnimatePresence>
          {GradesDisplayIsOpen && (
            <GradesModal
              allGradesData={allGradesData}
              GradesData={GradesData}
              marksData={marksData}
              onClose={() => setGradesDisplayIsOpen(false)}
              handleFetchGrades={handleFetchGrades}
              attendance={
                attendanceData?.attendance ||
                (unifiedAcademics.courses.length > 0 ? (unifiedAcademics.courses as any) : [])
              }
            />
          )}
        </AnimatePresence>

        <FeedbackStatusModal
          isOpen={showFeedbackStatus}
          onClose={() => setShowFeedbackStatus(false)}
          loginToVTOP={loginToVTOP}
        />
        <div className="px-4 py-4 sm:px-6 md:p-6 lg:p-10 max-w-7xl 2xl:max-w-[1440px] mx-auto w-full">
          <DashboardRoute route="home">
            <DashboardHomeFeature
              attendanceData={attendanceData}
              marksData={marksData}
              hostelData={hostelData}
              registeredEvents={registeredEvents}
              moodleData={moodleData}
              settings={settings}
              setSettings={setSettings}
              IDs={IDs}
              setActiveTab={setActiveTab}
              setActiveSubTab={setActiveSubTab}
              setHostelActiveSubTab={setHostelActiveSubTab}
              setActiveAttendanceSubTab={setActiveAttendanceSubTab}
              setActiveProfileSubTab={setActiveProfileSubTab}
              setActiveToolsSubTab={setActiveToolsSubTab}
              handleReloadRequest={handleReloadRequest}
              onOpenCommandPalette={onOpenCommandPalette}
              profileData={profileData || unifiedIdentity}
              ODhoursData={ODhoursData as any}
              calendarData={calendarData}
              ScheduleData={ScheduleData}
              setGradesDisplayIsOpen={setGradesDisplayIsOpen}
              setODhoursIsOpen={setODhoursIsOpen}
            />
          </DashboardRoute>

          {(["calendar", "od", "circulars", "predictor"] as const).map((page) => (
            <DashboardRoute
              key={page}
              route={page}
              enabled={Boolean(attendanceData?.attendance || unifiedAcademics.courses.length > 0)}
            >
              <DashboardAttendanceFeature
                activeSubTab={page}
                setActiveSubTab={(next) => setActiveTab(next)}
                attendanceData={attendanceData}
                calendarData={calendarData}
                scheduleData={ScheduleData}
                moodleData={moodleData}
                IDs={IDs}
                settings={settings}
                ODhoursData={ODhoursData as any}
                ODhoursIsOpen={ODhoursIsOpen}
                setODhoursIsOpen={setODhoursIsOpen}
                setIsSubpageOpen={setIsSubpageOpen}
                allGradesData={allGradesData}
                handleCalendarFetch={handleCalendarFetch}
                handleFetchMoodle={handleFetchMoodle}
                setActiveTab={setActiveTab}
                onOpenCourse={openCourse}
                onSystemBack={onSystemBack}
                loginToVTOP={loginToVTOP}
                resetKey={activePageResetKey}
              />
            </DashboardRoute>
          ))}

          <DashboardRoute route="academics">
            <DashboardAcademicsFeature
              activeSubTab={activeSubTab}
              setActiveSubTab={setActiveSubTab}
              marksData={marksData}
              marksStats={marksStats}
              allGradesData={allGradesData}
              gradesData={GradesData}
              attendanceData={attendanceData}
              pastSemesterData={pastSemesterData}
              calendarData={calendarData}
              scheduleData={ScheduleData}
              settings={settings}
              loginToVTOP={loginToVTOP}
              handleFetchGrades={handleAllGradesFetch}
              handleScheduleFetch={handleFetchSchedule}
              courseDashboardTarget={courseDashboardTarget}
              onClearCourseTarget={clearCourseTarget}
              resetKey={activePageResetKey}
            />
          </DashboardRoute>

          <DashboardRoute route="tools">
            <div className="animate-fadeIn">
              <DashboardToolsFeature
                marksData={marksData}
                marksStats={marksStats}
                allGradesData={allGradesData}
                attendanceData={attendanceData}
                loginToVTOP={loginToVTOP}
                IDs={IDs}
                activeToolsSubTab={activeToolsSubTab}
                setActiveToolsSubTab={setActiveToolsSubTab}
                setActiveTab={setActiveTab}
                onSystemBack={onSystemBack}
                calendarData={calendarData}
                decimalValues={settings.decimalValues}
                isDayscholarWithBus={settings.isDayscholarWithBus}
                handleReloadRequest={handleReloadRequest}
              />
            </div>
          </DashboardRoute>

          <DashboardRoute route="hostel">
            <DashboardHostelFeature
              activeSubTab={HostelActiveSubTab}
              setActiveSubTab={setHostelActiveSubTab}
              hostelData={hostelData}
              onFetchHostelDetails={handleHostelDetailsFetch}
              loginToVTOP={loginToVTOP}
              onSystemBack={onSystemBack}
            />
          </DashboardRoute>

          <DashboardUtilityRoutes
            onSystemBack={onSystemBack}
            handleReloadRequest={handleReloadRequest}
            dayscholarBuses={dayscholarBuses}
            transportBuses={transportBuses}
            transportData={transportData}
            transportLoading={transportLoading}
            refreshTransportBuses={refreshTransportBuses}
            transportBusesLoading={transportBusesLoading}
            IDs={IDs}
            loginToVTOP={loginToVTOP}
            setIsSubpageOpen={setIsSubpageOpen}
            registeredEvents={registeredEvents}
            setRegisteredEvents={setRegisteredEvents}
            attendanceData={attendanceData}
            isSubpageOpen={isSubpageOpen}
          />
          <DashboardRoute route="profile">
            <DashboardProfileFeature
              onOpenShortcutsHelp={onOpenShortcutsHelp}
              loginToVTOP={loginToVTOP}
              handleLogin={handleLogin}
              setIsReloading={setIsReloading}
              handleLogOutRequest={handleLogOutRequest}
              onRunSyncMode={onRunSyncMode}
              settings={settings}
              setSettings={setSettings}
              IDs={IDs}
              setIDs={setIDs}
            />
          </DashboardRoute>
        </div>
      </div>
    </div>
  );
}

export default memo(DashboardContent);
