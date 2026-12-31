"use client";

import { useState, useEffect } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom } from "@/store";
import ProfilePage from "../header/ProfilePage";
import ProfilePageNeo from "../header/ProfilePageNeo";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";
import { clearApiCache } from "../exams/GenericApiView";

interface ProfileTabProps {
  onOpenShortcutsHelp?: () => void;
  activeProfileSubTab: string;
  setActiveProfileSubTab: (val: string) => void;
  isLoggedIn: boolean;
  loginToVTOP: () => Promise<{ cookies: string[]; authorizedID: string; csrf: string }>;
  currSemesterID: string;
  setCurrSemesterID: (val: string) => void;
  handleLogin: any;
  setIsReloading: any;
  handleLogOutRequest: any;
  password: string | string[];
  username: string;
  setPassword: (val: string[]) => void;
  decimalValues: boolean;
  setDecimalValues: (val: boolean) => void;
  isDayscholarWithBus: boolean;
  setIsDayscholarWithBus: (val: boolean) => void;
  residentialStatus: string;
  setResidentialStatus: (val: "hosteller" | "dayscholar") => void;
  friendlyName: string;
  setFriendlyName: (val: string) => void;
  calendarType: any;
  setCalendarType: (val: any) => void;
  settings: any;
  setSettings: (val: any) => void;
  onRunSyncMode?: (modeId: string) => void;
}

function useCredentialSection(loginToVTOP: () => Promise<any>) {
  const [creds, setCreds] = useState<any>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    loginToVTOP()
      .then(setCreds)
      .catch(() => {});
  }, [loginToVTOP]);

  return {
    creds,
    refreshKey,
    setRefreshKey,
    reload: () => {
      clearApiCache();
      setRefreshKey((k) => k + 1);
    },
  };
}

export default function ProfileTab(props: ProfileTabProps) {
  const ProfilePageActive = useDesignSystemId() === "neobrutalism" ? ProfilePageNeo : ProfilePage;
  const {
    activeProfileSubTab,
    setActiveProfileSubTab,
    loginToVTOP,
    username,
    password,
    setPassword,
    onRunSyncMode,
    ...profilePageProps
  } = props;
  const { creds, refreshKey, reload } = useCredentialSection(loginToVTOP);
  const unifiedIdentity = useAtomValue(unifiedIdentityAtom);
  const resolvedUsername = username || unifiedIdentity.regNumber;
  const resolvedFriendlyName = props.friendlyName || unifiedIdentity.friendlyName;

  return (
    <div className="animate-fadeIn w-full max-w-7xl mx-auto">
      <ProfilePageActive
        {...profilePageProps}
        loginToVTOP={loginToVTOP}
        username={resolvedUsername}
        friendlyName={resolvedFriendlyName}
        password={password}
        setPassword={setPassword}
        creds={creds}
        refreshKey={refreshKey}
        onReload={reload}
        onRunSyncMode={onRunSyncMode}
        // "settings" is the category hub. It was "profile", which is a section
        // id, so an unset sub-tab skipped the hub and dropped the user straight
        // into Student Profile.
        mode={activeProfileSubTab || "settings"}
      />
    </div>
  );
}
