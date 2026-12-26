"use client";

import { useCallback } from "react";
import { clearEventHubSession } from "@/lib/sync-engine";
import { defaultCredentials } from "@/store/authAtoms";
import { defaultSettings } from "@/store/settingsAtoms";
import { clearStorageKeepingPrivateSignIn } from "@/lib/privateSignIn/preference";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import posthog from "@/lib/posthogClient";

interface LogoutActionOptions {
  theme: string | undefined;
  setTheme: (theme: string) => void;
  setIsLoggedIn: any;
  setIDs: any;
  setDemoMode: any;
  setAuthorizedID: any;
  setSettings: any;
  setAttendanceData: any;
  setMarksData: any;
  setGradesData: any;
  setScheduleData: any;
  setMessage: any;
  onSignedOut?: () => void;
}

/** Clears the signed-in session while preserving the user's theme and activity history. */
export function useLogoutAction({
  theme,
  setTheme,
  setIsLoggedIn,
  setIDs,
  setDemoMode,
  setAuthorizedID,
  setSettings,
  setAttendanceData,
  setMarksData,
  setGradesData,
  setScheduleData,
  setMessage,
  onSignedOut,
}: LogoutActionOptions) {
  return useCallback(() => {
    const savedTheme = (getTypedStorageItem("theme") as string) || theme || "light";
    if (process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST) {
      posthog.reset();
    }
    setIsLoggedIn(false);
    setIDs(defaultCredentials);
    setDemoMode(false);
    setAuthorizedID("");
    clearEventHubSession();

    const keysToKeep = ["activityTree", "theme"] as const;
    const saved: Record<string, any> = {};
    keysToKeep.forEach((key) => {
      saved[key] = getTypedStorageItem(key);
    });
    saved.theme = saved.theme || savedTheme;

    if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
      clearStorageKeepingPrivateSignIn();
    }
    keysToKeep.forEach((key) => {
      if (saved[key] !== null && saved[key] !== undefined) {
        setTypedStorageItem(key as any, saved[key]);
      }
    });

    setTheme(savedTheme);
    setSettings(defaultSettings);
    setAttendanceData({});
    setMarksData({});
    setGradesData({});
    setScheduleData({});
    setMessage("");
    onSignedOut?.();
  }, [
    theme,
    setTheme,
    setIsLoggedIn,
    setIDs,
    setDemoMode,
    setAuthorizedID,
    setSettings,
    setAttendanceData,
    setMarksData,
    setGradesData,
    setScheduleData,
    setMessage,
    onSignedOut,
  ]);
}
