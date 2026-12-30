"use client";

import dynamic from "next/dynamic";
import type { ComponentProps, ComponentType } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom, unifiedAcademicsAtom } from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import { DashboardRoute, useDashboardNavigator } from "./DashboardNavigator";
import type BusFinderComponent from "../dayscholar/BusFinder";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { GatedScreen } from "@/lib/designSystem/GatedScreen";
import BorrowedBooksPanel from "../libraries/BorrowedBooksPanel";

type BusFinderProps = ComponentProps<typeof BusFinderComponent>;

const CabShareTab = dynamic(() => import("../hostel/CabShare/CabShareTab"));
const BusFinder = dynamic(() => import("../dayscholar/BusFinder"));
const PaymentsTab = dynamic(() => import("../PaymentsTab"));
const LibrariesTab = dynamic(() => import("../libraries/LibrariesTab"));
const EventHubTab = dynamic(() => import("../events/EventHubTab"));
const ClubHubTab = dynamic(() => import("../clubs/ClubHubTab"));
const CommunityFeed = dynamic(() => import("../clubs/CommunityFeed"));
const FreeClassroomsTab = dynamic(() => import("../exams/FreeClassroomsTab"));
const FacultyScheduleTab = dynamic(() => import("../exams/FacultyScheduleTab"));
const FriendFinderTab = dynamic(() => import("../friendfinder/FriendFinderTab"));
const PaperScannerPage = dynamic(() => import("../tools/scanner/PaperScannerPage"));
const MoreTab = dynamic(() => import("../more/MoreTab"));
const AboutTab = dynamic(() => import("../AboutTab"));
const FeedbackReportPage = dynamic(() => import("../feedback/FeedbackReportPage"));
const StudentReportPage = dynamic(() => import("../reports/StudentReportPage"));

type DashboardAboutRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardAboutRoute({ onBack, Component = AboutTab }: DashboardAboutRouteProps = {}) {
  return (
    <GatedScreen screenId="about" featureId="about" fallback={null}>
      <Component onBack={onBack} />
    </GatedScreen>
  );
}

/** Real exported dashboard route component (uses GatedScreen). */
type DashboardFeedbackRouteProps = {
  onBack?: () => void;
  Component?: ComponentType<{ onBack?: () => void }>;
};

export function DashboardFeedbackRoute({ onBack, Component = FeedbackReportPage }: DashboardFeedbackRouteProps) {
  return (
    <GatedScreen screenId="feedback" featureId="feedback" fallback={null}>
      <Component onBack={onBack} />
    </GatedScreen>
  );
}

type DashboardStudentReportRouteProps = { Component?: ComponentType };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardStudentReportRoute({ Component = StudentReportPage }: DashboardStudentReportRouteProps = {}) {
  return (
    <GatedScreen screenId="more" featureId="more-hub" fallback={null}>
      <Component />
    </GatedScreen>
  );
}

type MoreTabProps = ComponentProps<typeof MoreTab>;
type DashboardMoreRouteProps = MoreTabProps & { Component?: ComponentType<MoreTabProps> };

/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardMoreRoute({ Component = MoreTab, ...props }: DashboardMoreRouteProps) {
  const rest = props as MoreTabProps;
  return (
    <GatedScreen screenId="more" featureId="more-hub" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type DashboardPaperScannerRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardPaperScannerRoute({ onBack, Component = PaperScannerPage }: DashboardPaperScannerRouteProps) {
  return (
    <GatedScreen screenId="paper-scanner" featureId="paper-scanner" fallback={null}>
      <Component onBack={onBack} />
    </GatedScreen>
  );
}

type DashboardFriendFinderRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFriendFinderRoute({ onBack, Component = FriendFinderTab }: DashboardFriendFinderRouteProps) {
  return (
    <GatedScreen screenId="friend-finder" featureId="friend-finder" fallback={null}>
      <Component onBack={onBack} />
    </GatedScreen>
  );
}

type FreeClassroomsTabProps = ComponentProps<typeof FreeClassroomsTab>;
type DashboardFreeClassroomsRouteProps = FreeClassroomsTabProps & {
  Component?: ComponentType<FreeClassroomsTabProps>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFreeClassroomsRoute({
  Component = FreeClassroomsTab,
  ...props
}: DashboardFreeClassroomsRouteProps) {
  const rest = props as FreeClassroomsTabProps;
  return (
    <GatedScreen screenId="free-classrooms" featureId="free-classrooms" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type FacultyScheduleTabProps = ComponentProps<typeof FacultyScheduleTab>;
type DashboardFacultyScheduleRouteProps = FacultyScheduleTabProps & {
  Component?: ComponentType<FacultyScheduleTabProps>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFacultyScheduleRoute({
  Component = FacultyScheduleTab,
  ...props
}: DashboardFacultyScheduleRouteProps) {
  const rest = props as FacultyScheduleTabProps;
  return (
    <GatedScreen screenId="faculty-schedule" featureId="faculty-schedule" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type CommunityFeedProps = ComponentProps<typeof CommunityFeed>;
type DashboardCommunityRouteProps = CommunityFeedProps & { Component?: ComponentType<CommunityFeedProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardCommunityRoute({ Component = CommunityFeed, ...props }: DashboardCommunityRouteProps) {
  const rest = props as CommunityFeedProps;
  return (
    <GatedScreen screenId="community" featureId="community-feed" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type DashboardCabShareRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardCabShareRoute({ onBack, Component = CabShareTab }: DashboardCabShareRouteProps) {
  return (
    <GatedScreen screenId="cabshare" featureId="cabshare" fallback={null}>
      <Component onBack={onBack} />
    </GatedScreen>
  );
}

type PaymentsTabProps = ComponentProps<typeof PaymentsTab>;
type DashboardPaymentsRouteProps = PaymentsTabProps & { Component?: ComponentType<PaymentsTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardPaymentsRoute({ Component = PaymentsTab, ...props }: DashboardPaymentsRouteProps) {
  const rest = props as PaymentsTabProps;
  return (
    <GatedScreen screenId="payments" featureId="payments" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type DashboardBusFinderRouteProps = BusFinderProps & { Component?: ComponentType<BusFinderProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardBusFinderRoute({ Component = BusFinder, ...props }: DashboardBusFinderRouteProps) {
  const rest = props as BusFinderProps;
  return (
    <GatedScreen screenId="transport" featureId="bus-finder" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

type LibrariesTabProps = ComponentProps<typeof LibrariesTab>;
type DashboardLibrariesRouteProps = LibrariesTabProps & { Component?: ComponentType<LibrariesTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardLibrariesRoute({ Component = LibrariesTab, ...props }: DashboardLibrariesRouteProps) {
  const rest = props as LibrariesTabProps;
  const librariesScreen = useResolvedScreen("libraries");
  const borrowedBooksEnabled = librariesScreen?.enabledFeatures.includes("borrowed-books") ?? true;
  return (
    <GatedScreen screenId="libraries" fallback={null}>
      <div className="space-y-4">
        {borrowedBooksEnabled ? <BorrowedBooksPanel /> : null}
        <Component {...rest} />
      </div>
    </GatedScreen>
  );
}

type EventHubTabProps = ComponentProps<typeof EventHubTab>;
type DashboardEventsRouteProps = EventHubTabProps & {
  Component?: ComponentType<EventHubTabProps & { eventDetailEnabled?: boolean }>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardEventsRoute({ Component = EventHubTab, ...props }: DashboardEventsRouteProps) {
  const rest = props as EventHubTabProps;
  const eventDetailEnabled = useResolvedScreen("events")?.enabledFeatures.includes("event-detail") ?? true;
  return (
    <GatedScreen screenId="events" featureId="event-list" fallback={null}>
      <Component {...rest} eventDetailEnabled={eventDetailEnabled} />
    </GatedScreen>
  );
}

type ClubHubTabProps = ComponentProps<typeof ClubHubTab>;
type DashboardClubsRouteProps = ClubHubTabProps & { Component?: ComponentType<ClubHubTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardClubsRoute({ Component = ClubHubTab, ...props }: DashboardClubsRouteProps) {
  const rest = props as ClubHubTabProps;
  return (
    <GatedScreen screenId="clubs" featureId="club-hub" fallback={null}>
      <Component {...rest} />
    </GatedScreen>
  );
}

interface DashboardUtilityRoutesProps {
  onSystemBack: () => void;
  /** Reload action for the semester pickers below; forces a full sync on switch. */
  handleReloadRequest?: (semesterId?: string, modeId?: string) => Promise<void>;
  dayscholarBuses: BusFinderProps["buses"];
  transportBuses: BusFinderProps["buses"];
  transportData: BusFinderProps["transportData"];
  transportLoading: boolean;
  refreshTransportBuses: BusFinderProps["onRefresh"];
  transportBusesLoading: boolean;
  IDs: any;
  loginToVTOP: any;
  setIsSubpageOpen: (isOpen: boolean) => void;
  registeredEvents: any;
  setRegisteredEvents: (events: any) => void;
  attendanceData: any;
  isSubpageOpen: boolean;
}

/** Lazy route roots for campus, transport, payment, and secondary pages. */
export default function DashboardUtilityRoutes({
  onSystemBack,
  handleReloadRequest,
  dayscholarBuses,
  transportBuses,
  transportData,
  transportLoading,
  refreshTransportBuses,
  transportBusesLoading,
  IDs,
  loginToVTOP,
  setIsSubpageOpen,
  registeredEvents,
  setRegisteredEvents,
  attendanceData,
  isSubpageOpen,
}: DashboardUtilityRoutesProps) {
  const { activeMoreSubTab, setActiveMoreSubTab } = useDashboardNavigator();
  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const resolvedIDs = IDs?.VtopUsername ? IDs : { ...IDs, VtopUsername: unifiedIdentity.regNumber };
  const resolvedAttendanceData =
    attendanceData ||
    (unifiedAcademics.courses.length > 0
      ? {
          attendance: unifiedAcademics.courses,
          semester: unifiedAcademics.semesterId,
        }
      : attendanceData);

  const busProps = {
    transportData,
    transportLoading,
    onRefresh: refreshTransportBuses,
    refreshing: transportBusesLoading,
    onBack: onSystemBack,
  };

  return (
    <>
      <DashboardRoute route="cabshare">
        <DashboardCabShareRoute onBack={onSystemBack} />
      </DashboardRoute>
      {/* BusFinder owns page chrome; refresh remains in the app shell action slot. */}
      <DashboardRoute route="dayscholar">
        <DashboardBusFinderRoute {...busProps} buses={dayscholarBuses} />
      </DashboardRoute>
      <DashboardRoute route="transport">
        <DashboardBusFinderRoute {...busProps} buses={transportBuses} />
      </DashboardRoute>
      <DashboardRoute route="payments">
        <DashboardPaymentsRoute loginToVTOP={loginToVTOP} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="libraries">
        <DashboardLibrariesRoute loginToVTOP={loginToVTOP} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="events">
        <DashboardEventsRoute
          IDs={resolvedIDs}
          onBack={onSystemBack}
          setIsSubpageOpen={setIsSubpageOpen}
          registeredEvents={registeredEvents}
          setRegisteredEvents={setRegisteredEvents}
        />
      </DashboardRoute>
      <DashboardRoute route="clubs">
        <DashboardClubsRoute IDs={resolvedIDs} loginToVTOP={loginToVTOP} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="community">
        <DashboardCommunityRoute IDs={resolvedIDs} loginToVTOP={loginToVTOP} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="free-class">
        <DashboardFreeClassroomsRoute onBack={onSystemBack} handleReloadRequest={handleReloadRequest} />
      </DashboardRoute>
      <DashboardRoute route="faculty-schedule">
        <DashboardFacultyScheduleRoute onBack={onSystemBack} handleReloadRequest={handleReloadRequest} />
      </DashboardRoute>
      <DashboardRoute route="friend-finder">
        <DashboardFriendFinderRoute onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="paper-scanner">
        <DashboardPaperScannerRoute onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="student-report">
        <DashboardStudentReportRoute />
      </DashboardRoute>
      <DashboardRoute route="more">
        <DashboardMoreRoute
          attendanceData={resolvedAttendanceData}
          activeMoreSubTab={activeMoreSubTab}
          setActiveMoreSubTab={setActiveMoreSubTab}
          IDs={resolvedIDs}
          loginToVTOP={loginToVTOP}
          isSubpageOpen={isSubpageOpen}
          setIsSubpageOpen={setIsSubpageOpen}
        />
      </DashboardRoute>
      <DashboardRoute route="about">
        <DashboardAboutRoute onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="feedback">
        <DashboardFeedbackRoute onBack={onSystemBack} />
      </DashboardRoute>
    </>
  );
}
