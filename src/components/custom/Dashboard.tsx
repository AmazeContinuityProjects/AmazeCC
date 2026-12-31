"use client";
import { resolveShellNavigationMode, resolveShellSlot, resolveShellStatsMode } from "@/lib/ui-engine";
import NavigationTabs from "./header/NavigationTabs";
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
import { useDesignSystemId, useEngineConfig } from "@/lib/designSystem/useDesignSystem";
import { resolveRouteScreenId } from "@/lib/designSystem/routeScreens";
import { getShellExperience } from "@/lib/ui-engine/core/shells";
import { shouldShowGpa } from "@/lib/settingsVisibility";
import { privacyCategories } from "@/lib/privacyMode";

import { useDashboardWelcomeState } from "./dashboard/useDashboardWelcomeState";
import UniCCStatsStrip from "./dashboard/UniCCStatsStrip";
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
const GradesModalNeo = dynamic(() => import("./exams/GradesModalNeo"), { loading: FeatureLoading });
const DashboardAttendanceFeature = dynamic(() => import("./dashboard/DashboardAttendanceFeature"), {
  loading: FeatureLoading,
});
const DashboardAcademicsFeature = dynamic(() => import("./dashboard/DashboardAcademicsFeature"), {
  loading: FeatureLoading,
});
const AmazeOnboardingFlow = dynamic(() => import("./onboarding/AmazeOnboardingFlow"), { loading: FeatureLoading });
const AmazeOnboardingFlowNeo = dynamic(() => import("./onboarding/AmazeOnboardingFlowNeo"), {
  loading: FeatureLoading,
});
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
  const designSystemId = useDesignSystemId();
  const engineConfig = useEngineConfig();
  const GradesModalActive = designSystemId === "neobrutalism" ? GradesModalNeo : GradesModal;
  const shellId = getShellExperience(designSystemId).shellId;
  const navigationSlot = resolveShellSlot("shell.navigation", designSystemId, engineConfig);
  const statsSlot = resolveShellSlot("shell.stats-strip", designSystemId, engineConfig);
  const navigationMode = resolveShellNavigationMode(navigationSlot, shellId);
  const statsMode = resolveShellStatsMode(statsSlot);
  const hasSidebarNavigation = navigationMode === "sidebar";
  const hasPersistentBottomNav = navigationMode === "bottom-nav";
  const hasMobileBottomNav = navigationMode !== "unicc-header";
  const sidebarSpacingClass =
    shellId === "anas"
      ? settings.isSidebarCollapsed
        ? "md:pl-[72px]"
        : "md:pl-[72px] lg:pl-[280px]"
      : settings.isSidebarCollapsed
        ? "md:pl-24"
        : "md:pl-24 lg:pl-80";
  const bottomNavPaddingClass = "pb-[calc(6rem+env(safe-area-inset-bottom,0px))]";
  const contentFrameSpacingClass = [
    hasSidebarNavigation ? sidebarSpacingClass : "",
    hasPersistentBottomNav ? bottomNavPaddingClass : hasMobileBottomNav ? `${bottomNavPaddingClass} md:pb-0` : "pb-0",
  ]
    .filter(Boolean)
    .join(" ");
  // UniCC (minimalist) paints its page in the reference's gray/slate/black
  // chrome instead of the semantic token surface.
  const contentBackgroundClass =
    shellId === "unicc"
      ? "bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100"
      : "bg-background text-text-primary";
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
  } = useDashboardWelcomeState({ demoMode, interfaceChosen: settings?.interfaceChosen });

  const [isSubpageOpen, setIsSubpageOpen] = useState(false);
  const [showFeedbackStatus, setShowFeedbackStatus] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (settings.calmPalette) {
      document.documentElement.setAttribute("data-calm-palette", "true");
    } else {
      document.documentElement.removeAttribute("data-calm-palette");
    }
  }, [settings.calmPalette]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const engineBorder = resolveShellSlot("shell.card-border", designSystemId, engineConfig);
    const effective = settings.cardBorder ?? engineBorder;
    if (effective === "strong") {
      document.documentElement.setAttribute("data-card-border", "strong");
    } else {
      document.documentElement.removeAttribute("data-card-border");
    }
  }, [settings.cardBorder, designSystemId, engineConfig]);
  const [ffcsFeedback, setFfcsFeedback] = useState<{
    MidSem?: { Curriculum?: unknown; Course?: unknown };
    EndSem?: { Curriculum?: unknown; Course?: unknown };
  } | null>(null);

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

  const odDays = Array.isArray(ODhoursData)
    ? (ODhoursData as unknown as Array<{ courses?: unknown; total?: number }>)
    : [];
  const totalODHours =
    odDays.length > 0 && odDays[0]?.courses ? odDays.reduce((sum, day) => sum + (Number(day?.total) || 0), 0) : 0;
  const normalizedOverallAttendance =
    settings.attendancePercentageOrString === "percentage"
      ? unifiedAcademics.overallAttendancePercentage > 0
        ? `${unifiedAcademics.overallAttendancePercentage}%`
        : undefined
      : unifiedAcademics.overallAttendanceFormatted;
  const attendanceSummary = attendancePercentage as { percentage?: unknown; str?: unknown } | null;
  const rawAttendanceValue = attendanceSummary?.[settings.attendancePercentageOrString];
  const attendanceValue =
    rawAttendanceValue !== undefined && rawAttendanceValue !== null
      ? `${rawAttendanceValue}${settings.attendancePercentageOrString === "percentage" ? "%" : ""}`
      : normalizedOverallAttendance || "—";
  // Structured Mid/End feedback state for the compact UniCC stat card; the
  // reference shows two status columns instead of one long sentence.
  const feedbackStatus = ffcsFeedback
    ? {
        midGiven: Boolean(ffcsFeedback?.MidSem?.Curriculum && ffcsFeedback?.MidSem?.Course),
        endGiven: Boolean(ffcsFeedback?.EndSem?.Curriculum && ffcsFeedback?.EndSem?.Course),
      }
    : null;
  const marksSummary = marksData as {
    cgpa?: { cgpa?: unknown; creditsEarned?: unknown; nonGradedRequirement?: unknown };
  } | null;
  const cgpaValue = marksSummary?.cgpa?.cgpa ?? unifiedAcademics.cgpa;
  const cgpaIsPrivate =
    privacyCategories(settings).includes("cgpa") || Boolean(settings.CGPAHidden || settings.blurGrades);
  const creditsValue =
    marksSummary?.cgpa?.creditsEarned ??
    (unifiedAcademics.grades as { cgpa?: { creditsEarned?: unknown } } | undefined)?.cgpa?.creditsEarned;
  const totalCredits =
    creditsValue !== undefined && creditsValue !== null && creditsValue !== ""
      ? Number(creditsValue) + Number(marksSummary?.cgpa?.nonGradedRequirement || 0)
      : Number.NaN;
  const uniCCStatsCards = [
    {
      id: "attendance",
      label: "Attendance",
      value: attendanceValue,
      onSelect: () => selectTab("calendar"),
      ariaLabel: "Open attendance",
    },
    {
      id: "od-hours",
      label: "OD hours",
      value: `${totalODHours}/40`,
      onSelect: () => selectTab("od"),
      ariaLabel: "Open OD hours",
    },
    ...(feedbackStatus
      ? [
          {
            id: "feedback",
            label: "Feedback",
            wide: true,
            body: (
              <div className="mt-2 flex items-center justify-center gap-3 text-center">
                <div className="flex flex-col items-center">
                  <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">Mid Sem</span>
                  <span
                    className={`whitespace-nowrap text-base font-bold ${
                      feedbackStatus.midGiven ? "text-green-500" : "text-red-500"
                    }`}
                  >
                    {feedbackStatus.midGiven ? "Given" : "Not Given"}
                  </span>
                </div>
                <div className="h-8 w-px shrink-0 rounded-full bg-gray-300 dark:bg-gray-600" aria-hidden="true" />
                <div className="flex flex-col items-center">
                  <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">End Sem</span>
                  <span
                    className={`whitespace-nowrap text-base font-bold ${
                      feedbackStatus.endGiven ? "text-green-500" : "text-red-500"
                    }`}
                  >
                    {feedbackStatus.endGiven ? "Given" : "Not Given"}
                  </span>
                </div>
              </div>
            ),
            onSelect: openFeedbackStatus,
            ariaLabel: "Open feedback status",
          },
        ]
      : []),
    ...(shouldShowGpa(settings)
      ? [
          {
            id: "cgpa",
            label: "CGPA",
            value: <span data-private="cgpa">{cgpaIsPrivate ? "###" : String(cgpaValue ?? "—")}</span>,
            onSelect: () => {
              selectTab("academics");
              setActiveSubTab("grades");
            },
            ariaLabel: "Open grades",
          },
        ]
      : []),
    {
      id: "credits",
      label: "Credits Earned",
      value: Number.isFinite(totalCredits) ? String(totalCredits) : "—",
      onSelect: () => {
        selectTab("academics");
        setActiveSubTab("curriculum");
      },
      ariaLabel: "Open curriculum and credits",
    },
  ];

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
    const OnboardingFlowActive = designSystemId === "neobrutalism" ? AmazeOnboardingFlowNeo : AmazeOnboardingFlow;
    return (
      <OnboardingFlowActive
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
    <div
      className={`dashboard-shell w-full ${shellId === "unicc" ? "overflow-hidden" : "overflow-visible"}`}
      data-shell-experience={shellId}
    >
      <NavigationTabs
        activeTab={activeTab}
        activeScreenId={resolveRouteScreenId(activeTab)}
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
        className={`dashboard-content relative ${contentBackgroundClass} min-h-[100dvh] transition-[padding] duration-300 ${contentFrameSpacingClass} w-full overflow-x-clip`}
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        {statsMode === "unicc" && activeTab !== "profile" ? <UniCCStatsStrip cards={uniCCStatsCards} /> : null}
        <AnimatePresence>
          {GradesDisplayIsOpen && (
            <GradesModalActive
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
        <div
          className={
            shellId === "unicc"
              ? "mx-auto w-full px-4 pb-6 pt-0 md:px-6"
              : "px-4 py-4 md:p-6 lg:p-10 max-w-7xl mx-auto w-full"
          }
        >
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
