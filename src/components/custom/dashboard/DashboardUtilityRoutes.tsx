"use client";

import dynamic from "next/dynamic";
import type { ComponentProps, ComponentType } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom } from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import { DashboardRoute } from "./DashboardNavigator";
import type BusFinderComponent from "../dayscholar/BusFinder";
import { useDesignSystemId, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { resolveScreenViewVariant } from "@/lib/ui-engine";
import { GatedScreen } from "@/lib/designSystem/GatedScreen";
import BorrowedBooksPanel from "../libraries/BorrowedBooksPanel";

type BusFinderProps = ComponentProps<typeof BusFinderComponent>;

const CabShareTab = dynamic(() => import("../hostel/CabShare/CabShareTab"));
const CabShareTabNeo = dynamic(() => import("../hostel/CabShare/CabShareTabNeo"));
const BusFinder = dynamic(() => import("../dayscholar/BusFinder"));
const BusFinderNeo = dynamic(() => import("../dayscholar/BusFinderNeo"));
const UniCCTransportView = dynamic(() => import("../dayscholar/UniCCTransportView"));
const PaymentsTab = dynamic(() => import("../PaymentsTab"));
const PaymentsTabNeo = dynamic(() => import("../PaymentsTabNeo"));
const LibrariesTab = dynamic(() => import("../libraries/LibrariesTab"));
const LibrariesTabNeo = dynamic(() => import("../libraries/LibrariesTabNeo"));
const EventHubTab = dynamic(() => import("../events/EventHubTab"));
const EventHubTabNeo = dynamic(() => import("../events/EventHubTabNeo"));
const ClubHubTab = dynamic(() => import("../clubs/ClubHubTab"));
const ClubHubTabNeo = dynamic(() => import("../clubs/ClubHubTabNeo"));
const CommunityFeed = dynamic(() => import("../clubs/CommunityFeed"));
const CommunityFeedNeo = dynamic(() => import("../clubs/CommunityFeedNeo"));
const FreeClassroomsTab = dynamic(() => import("../exams/FreeClassroomsTab"));
const FreeClassroomsTabNeo = dynamic(() => import("../exams/FreeClassroomsTabNeo"));
const FacultyScheduleTab = dynamic(() => import("../exams/FacultyScheduleTab"));
const FacultyScheduleTabNeo = dynamic(() => import("../exams/FacultyScheduleTabNeo"));
const FriendFinderTab = dynamic(() => import("../friendfinder/FriendFinderTab"));
const FriendFinderTabNeo = dynamic(() => import("../friendfinder/FriendFinderTabNeo"));
const PaperScannerPage = dynamic(() => import("../tools/scanner/PaperScannerPage"));
const PaperScannerPageNeo = dynamic(() => import("../tools/scanner/PaperScannerPageNeo"));
const MoreTab = dynamic(() => import("../more/MoreTab"));
const AboutTab = dynamic(() => import("../AboutTab"));
const AboutTabNeo = dynamic(() => import("../AboutTabNeo"));
const FeedbackReportPage = dynamic(() => import("../feedback/FeedbackReportPage"));
const FeedbackReportPageNeo = dynamic(() => import("../feedback/FeedbackReportPageNeo"));
const StudentReportPage = dynamic(() => import("../reports/StudentReportPage"));
const StudentReportPageNeo = dynamic(() => import("../reports/StudentReportPageNeo"));

type DashboardAboutRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardAboutRoute({ onBack, Component }: DashboardAboutRouteProps = {}) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? AboutTabNeo : AboutTab);
  return (
    <GatedScreen screenId="about" featureId="about" fallback={null}>
      <ActiveComponent onBack={onBack} />
    </GatedScreen>
  );
}

/** Real exported dashboard route component (uses GatedScreen). */
type DashboardFeedbackRouteProps = {
  onBack?: () => void;
  Component?: ComponentType<{ onBack?: () => void }>;
};

export function DashboardFeedbackRoute({ onBack, Component }: DashboardFeedbackRouteProps) {
  const isNeo = useDesignSystemId() === "neobrutalism";
  const ActiveComponent = Component ?? (isNeo ? FeedbackReportPageNeo : FeedbackReportPage);
  return (
    <GatedScreen screenId="feedback" featureId="feedback" fallback={null}>
      <ActiveComponent onBack={onBack} />
    </GatedScreen>
  );
}

type DashboardStudentReportRouteProps = { Component?: ComponentType };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardStudentReportRoute({ Component }: DashboardStudentReportRouteProps = {}) {
  const ActiveComponent =
    Component ?? (useDesignSystemId() === "neobrutalism" ? StudentReportPageNeo : StudentReportPage);
  return (
    <GatedScreen screenId="more" featureId="more-hub" fallback={null}>
      <ActiveComponent />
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
export function DashboardPaperScannerRoute({ onBack, Component }: DashboardPaperScannerRouteProps) {
  const ActiveComponent =
    Component ?? (useDesignSystemId() === "neobrutalism" ? PaperScannerPageNeo : PaperScannerPage);
  return (
    <GatedScreen screenId="paper-scanner" featureId="paper-scanner" fallback={null}>
      <ActiveComponent onBack={onBack} />
    </GatedScreen>
  );
}

type DashboardFriendFinderRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFriendFinderRoute({ onBack, Component }: DashboardFriendFinderRouteProps) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? FriendFinderTabNeo : FriendFinderTab);
  return (
    <GatedScreen screenId="friend-finder" featureId="friend-finder" fallback={null}>
      <ActiveComponent onBack={onBack} />
    </GatedScreen>
  );
}

type FreeClassroomsTabProps = ComponentProps<typeof FreeClassroomsTab>;
type DashboardFreeClassroomsRouteProps = FreeClassroomsTabProps & {
  Component?: ComponentType<FreeClassroomsTabProps>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFreeClassroomsRoute({ Component, ...props }: DashboardFreeClassroomsRouteProps) {
  const ActiveComponent =
    Component ?? (useDesignSystemId() === "neobrutalism" ? FreeClassroomsTabNeo : FreeClassroomsTab);
  const rest = props as FreeClassroomsTabProps;
  return (
    <GatedScreen screenId="free-classrooms" featureId="free-classrooms" fallback={null}>
      <ActiveComponent {...rest} />
    </GatedScreen>
  );
}

type FacultyScheduleTabProps = ComponentProps<typeof FacultyScheduleTab>;
type DashboardFacultyScheduleRouteProps = FacultyScheduleTabProps & {
  Component?: ComponentType<FacultyScheduleTabProps>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardFacultyScheduleRoute({ Component, ...props }: DashboardFacultyScheduleRouteProps) {
  const ActiveComponent =
    Component ?? (useDesignSystemId() === "neobrutalism" ? FacultyScheduleTabNeo : FacultyScheduleTab);
  const rest = props as FacultyScheduleTabProps;
  return (
    <GatedScreen screenId="faculty-schedule" featureId="faculty-schedule" fallback={null}>
      <ActiveComponent {...rest} />
    </GatedScreen>
  );
}

type CommunityFeedProps = ComponentProps<typeof CommunityFeed>;
type DashboardCommunityRouteProps = CommunityFeedProps & { Component?: ComponentType<CommunityFeedProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardCommunityRoute({ Component, ...props }: DashboardCommunityRouteProps) {
  const rest = props as CommunityFeedProps;
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? CommunityFeedNeo : CommunityFeed);
  return (
    <GatedScreen screenId="community" featureId="community-feed" fallback={null}>
      <ActiveComponent {...rest} />
    </GatedScreen>
  );
}

type DashboardCabShareRouteProps = { onBack?: () => void; Component?: ComponentType<{ onBack?: () => void }> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardCabShareRoute({ onBack, Component }: DashboardCabShareRouteProps) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? CabShareTabNeo : CabShareTab);
  return (
    <GatedScreen screenId="cabshare" featureId="cabshare" fallback={null}>
      <ActiveComponent onBack={onBack} />
    </GatedScreen>
  );
}

type PaymentsTabProps = ComponentProps<typeof PaymentsTab>;
type DashboardPaymentsRouteProps = PaymentsTabProps & { Component?: ComponentType<PaymentsTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardPaymentsRoute({ Component, ...props }: DashboardPaymentsRouteProps) {
  const rest = props as PaymentsTabProps;
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? PaymentsTabNeo : PaymentsTab);
  return (
    <GatedScreen screenId="payments" featureId="payments" fallback={null}>
      <ActiveComponent {...rest} />
    </GatedScreen>
  );
}

type DashboardBusFinderRouteProps = BusFinderProps & { Component?: ComponentType<BusFinderProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardBusFinderRoute({ Component, ...props }: DashboardBusFinderRouteProps) {
  const rest = props as BusFinderProps;
  const designSystemId = useDesignSystemId();
  const ActiveComponent =
    Component ??
    (designSystemId === "neobrutalism"
      ? BusFinderNeo
      : resolveScreenViewVariant("transport", "view.transport", designSystemId) === "unicc"
        ? UniCCTransportView
        : BusFinder);
  return (
    <GatedScreen screenId="transport" featureId="bus-finder" fallback={null}>
      <ActiveComponent {...rest} />
    </GatedScreen>
  );
}

type LibrariesTabProps = ComponentProps<typeof LibrariesTab>;
type DashboardLibrariesRouteProps = LibrariesTabProps & { Component?: ComponentType<LibrariesTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardLibrariesRoute({ Component, ...props }: DashboardLibrariesRouteProps) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? LibrariesTabNeo : LibrariesTab);
  const rest = props as LibrariesTabProps;
  const librariesScreen = useResolvedScreen("libraries");
  const borrowedBooksEnabled = librariesScreen?.enabledFeatures.includes("borrowed-books") ?? true;
  return (
    <GatedScreen screenId="libraries" fallback={null}>
      <div className="space-y-4">
        {borrowedBooksEnabled ? <BorrowedBooksPanel /> : null}
        <ActiveComponent {...rest} />
      </div>
    </GatedScreen>
  );
}

type EventHubTabProps = ComponentProps<typeof EventHubTab>;
type DashboardEventsRouteProps = EventHubTabProps & {
  Component?: ComponentType<EventHubTabProps & { eventDetailEnabled?: boolean }>;
};
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardEventsRoute({ Component, ...props }: DashboardEventsRouteProps) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? EventHubTabNeo : EventHubTab);
  const rest = props as EventHubTabProps;
  const eventDetailEnabled = useResolvedScreen("events")?.enabledFeatures.includes("event-detail") ?? true;
  return (
    <GatedScreen screenId="events" featureId="event-list" fallback={null}>
      <ActiveComponent {...rest} eventDetailEnabled={eventDetailEnabled} />
    </GatedScreen>
  );
}

type ClubHubTabProps = ComponentProps<typeof ClubHubTab>;
type DashboardClubsRouteProps = ClubHubTabProps & { Component?: ComponentType<ClubHubTabProps> };
/** Real exported dashboard route component (uses GatedScreen). */
export function DashboardClubsRoute({ Component, ...props }: DashboardClubsRouteProps) {
  const ActiveComponent = Component ?? (useDesignSystemId() === "neobrutalism" ? ClubHubTabNeo : ClubHubTab);
  const rest = props as ClubHubTabProps;
  return (
    <GatedScreen screenId="clubs" featureId="club-hub" fallback={null}>
      <ActiveComponent {...rest} />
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
  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const resolvedIDs = IDs?.VtopUsername ? IDs : { ...IDs, VtopUsername: unifiedIdentity.regNumber };

  const busProps = {
    transportData,
    transportLoading,
    onRefresh: refreshTransportBuses,
    refreshing: transportBusesLoading,
    onBack: onSystemBack,
  };

  return (
    <>
      {/* BusFinder owns page chrome; refresh remains in the app shell action slot. */}
      <DashboardRoute route="dayscholar">
        <DashboardBusFinderRoute {...busProps} buses={dayscholarBuses} />
      </DashboardRoute>
      <DashboardRoute route="transport">
        <DashboardBusFinderRoute {...busProps} buses={transportBuses} />
      </DashboardRoute>
      <DashboardRoute route="clubs">
        <DashboardClubsRoute IDs={resolvedIDs} loginToVTOP={loginToVTOP} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="community">
        <DashboardCommunityRoute IDs={resolvedIDs} onBack={onSystemBack} />
      </DashboardRoute>
      <DashboardRoute route="free-class">
        <DashboardFreeClassroomsRoute onBack={onSystemBack} handleReloadRequest={handleReloadRequest} />
      </DashboardRoute>
      <DashboardRoute route="faculty-schedule">
        <DashboardFacultyScheduleRoute onBack={onSystemBack} handleReloadRequest={handleReloadRequest} />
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
