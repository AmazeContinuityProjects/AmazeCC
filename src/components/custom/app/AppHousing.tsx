"use client";

import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { LazyMotion } from "framer-motion";
import { credentialsAtom, demoModeAtom, isLoggedInAtom } from "@/store";
import { storage } from "@/lib/storage";
import { hasStoredVtopCredentials } from "@/components/custom/app/readBootstrapSnapshot";
import { syncCurrentUserPostHogIdentity } from "@/lib/posthog";
import { useSyncSessionBridge } from "@/components/custom/app/useSyncSessionBridge";
import SyncSessionHost from "@/components/custom/app/SyncSessionHost";

const loadFeatures = () => import("framer-motion").then((mod) => mod.domMax);

// A layout effect on the client, a plain effect in the prerender, so the
// static HTML pass never warns about useLayoutEffect doing nothing on the server.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface AppHousingProps {
  children: ReactNode;
  route?: string;
  semester?: string;
  /**
   * Whether to mount the global SyncSessionHost. Defaults to true.
   * Set false if the caller renders its own custom-configured SyncSessionHost (e.g. Main.tsx).
   */
  mountSyncHost?: boolean;
}

/**
 * Shared App Housing:
 * Provides universal session hydration from storage, global sync-engine bridge,
 * PostHog identification, and mounts the unified Sync Engine bottom sheet.
 * Used across Main, Friend Finder, FFCS, and other standalone routes.
 */
export default function AppHousing({
  children,
  route,
  semester = "CH20262705",
  mountSyncHost = true,
}: AppHousingProps) {
  const isLoggedIn = useAtomValue(isLoggedInAtom);
  const setIsLoggedIn = useSetAtom(isLoggedInAtom);
  const setDemoMode = useSetAtom(demoModeAtom);
  const setIDs = useSetAtom(credentialsAtom);

  // 1. Bridge sync engine progress events into atoms
  useSyncSessionBridge();

  // 2. Hydrate the session cache from storage before paint. As an effect this
  //    flashed the signed-out landing for a frame on every reload of a
  //    signed-in student; a layout effect settles it pre-paint.
  useIsomorphicLayoutEffect(() => {
    const hydrate = () => {
      try {
        const idsRaw = storage.ids.get();
        const storedUsername = storage.username.get();
        const storedPassword = storage.password.get();
        const isDemoStored = storage.demoMode.get();
        const hasVtop = hasStoredVtopCredentials(idsRaw, storedUsername, storedPassword);
        // A stored VTOP session is a session too, even when the password was
        // not kept (AmazeID sign-in, or a cleared IDs key): the request layer
        // restores those cookies itself, so the page must not show the signed
        // out landing over a working session.
        const storedSession = storage.vtopSession.get();
        const sessionCookies = storedSession?.cookies;
        const hasVtopSession = Boolean(
          sessionCookies &&
          (Array.isArray(sessionCookies) ? sessionCookies.length > 0 : String(sessionCookies).trim().length > 0),
        );

        if (hasVtop || isDemoStored || hasVtopSession) {
          setIsLoggedIn(true);
          setDemoMode(Boolean(isDemoStored));
          setIDs({
            VtopUsername: storedUsername || "",
            VtopPassword: storedPassword || "",
            MoodleUsername: storage.moodleUsername.get() || "",
            MoodlePassword: storage.moodlePassword.get() || "",
            ...(idsRaw || {}),
          });
        }
      } catch {
        // Storage access guard
      }
    };
    hydrate();

    // Another tab signing in shares localStorage with this one; follow it
    // instead of staying on a stale signed-out shell until a reload.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || ["IDs", "username", "password", "demoMode"].includes(event.key)) hydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [setIsLoggedIn, setDemoMode, setIDs]);

  // 3. Keep PostHog registered whenever user is logged in
  useEffect(() => {
    if (isLoggedIn) {
      syncCurrentUserPostHogIdentity({
        route,
        semester,
      });
    }
  }, [isLoggedIn, route, semester]);

  return (
    <LazyMotion features={loadFeatures}>
      {mountSyncHost && <SyncSessionHost />}
      {children}
    </LazyMotion>
  );
}
