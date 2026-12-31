"use client";

import type { ComponentProps } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom, unifiedAcademicsAtom } from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import SimplifiedHome from "../mobile/SimplifiedMobileHome";
import SimplifiedHomeNeo from "../mobile/SimplifiedMobileHomeNeo";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useDesignSystemId, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { isFeatureEnabled } from "@/lib/designSystem/features";
import { useFeatureDecisions } from "@/lib/designSystem/useDesignSystem";
import GamesPanel from "../games/GamesPanel";
import AppLockGate from "../security/AppLockGate";

type SimplifiedHomeProps = ComponentProps<typeof SimplifiedHome>;

interface DashboardHomeFeatureProps extends SimplifiedHomeProps {
  calendarData?: SimplifiedHomeProps["calendarData"];
  ScheduleData?: SimplifiedHomeProps["ScheduleData"];
  setActiveToolsSubTab?: SimplifiedHomeProps["setActiveToolsSubTab"];
  setGradesDisplayIsOpen?: SimplifiedHomeProps["setGradesDisplayIsOpen"];
}

/** Renders the home dashboard (screen definition driven). */
export default function DashboardHomeFeature(props: DashboardHomeFeatureProps) {
  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const homeScreen = useResolvedScreen("home");
  const decisions = useFeatureDecisions();
  // Neobrutalism uses Anas's home composition (WeekView, ExamWeekCard,
  // MessToday, sync status); classic and UniCC keep the shared home.
  const designSystemId = useDesignSystemId();
  const Home = designSystemId === "neobrutalism" ? SimplifiedHomeNeo : SimplifiedHome;
  const gamesEnabled = homeScreen?.enabledFeatures.includes("games") ?? true;
  const quickActionsEnabled = homeScreen?.enabledFeatures.includes("quick-actions") ?? true;
  const attendanceSummaryEnabled = homeScreen?.enabledFeatures.includes("attendance-summary") ?? true;
  const upcomingClassesEnabled = homeScreen?.enabledFeatures.includes("upcoming-classes") ?? true;
  const appLockEnabled = isFeatureEnabled("app-lock", decisions);

  const normalizedProfile = props.profileData || {
    name: unifiedIdentity.name,
    studentName: unifiedIdentity.name,
    branch: unifiedIdentity.programme,
    programme: unifiedIdentity.programme,
    school: unifiedIdentity.school,
    campus: unifiedIdentity.campus,
    regNo: unifiedIdentity.regNumber,
    registerNumber: unifiedIdentity.regNumber,
    image: unifiedIdentity.photo,
    photo: unifiedIdentity.photo,
    email: unifiedIdentity.email,
    mobileNumber: unifiedIdentity.phone,
    bloodGroup: unifiedIdentity.bloodGroup,
  };

  const enhancedProps: DashboardHomeFeatureProps = {
    ...props,
    profileData: normalizedProfile,
    attendanceData:
      props.attendanceData ||
      (unifiedAcademics.courses.length > 0
        ? {
            attendance: unifiedAcademics.courses,
            semester: unifiedAcademics.semesterId,
          }
        : props.attendanceData),
  };

  return (
    <ScreenFrame screenId="home">
      <AppLockGate enabled={appLockEnabled}>
        <div className="space-y-4">
          {gamesEnabled ? <GamesPanel /> : null}
          <Home
            {...enhancedProps}
            quickActionsEnabled={quickActionsEnabled}
            attendanceSummaryEnabled={attendanceSummaryEnabled}
            upcomingClassesEnabled={upcomingClassesEnabled}
          />
        </div>
      </AppLockGate>
    </ScreenFrame>
  );
}
