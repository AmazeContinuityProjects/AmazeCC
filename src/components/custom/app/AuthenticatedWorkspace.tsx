"use client";

import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import NewYearGate from "./NewYearWelcome";
import { demoModeAtom, isLoggedInAtom, showIntroAtom } from "@/store";
import AppIntroExperience from "./AppIntroExperience";
// Static, not dynamic: this is the signed-in shell itself. A dynamic import
// here paints an empty screen on every warm start even when all caches are
// already in localStorage — the exact "needs a fast connection" feeling.
import DashboardContent from "../Dashboard";
import { useDashboardScreenHistory } from "../dashboard/useDashboardScreenHistory";
import type { IntroLogin } from "../onboarding/OnboardingIntro";

interface AuthenticatedWorkspaceProps {
  handleLogOutRequest: () => void;
  handleReloadRequest: (semesterId?: string, modeId?: string) => Promise<void>;
  loginToVTOP: () => Promise<any>;
  handleLogin: (semesterId?: string, ids?: any) => Promise<any>;
  onOpenCommandPalette: () => void;
  onOpenShortcutsHelp: () => void;
  onRunSyncMode: (modeId: string) => void;
  /** First-run sign-in / sync / welcome screens that precede the onboarding steps. */
  intro?: {
    initialPhase: "login" | "welcome";
    login: IntroLogin;
  };
  /**
   * False only for the pre-hydration frame. The hero must not latch from a
   * default atom state: a returning student's `isLoggedIn` is set in a layout
   * effect, and latching `introActive` before that keeps the sign-in screen up
   * even after the session is restored.
   */
  hydrated?: boolean;
}

/** Owns the signed-in experience boundary and its dashboard history wiring. */
export default function AuthenticatedWorkspace(props: AuthenticatedWorkspaceProps) {
  const isLoggedIn = useAtomValue(isLoggedInAtom);
  const demoMode = useAtomValue(demoModeAtom);
  const showIntro = useAtomValue(showIntroAtom);
  const { goBack, collapseLastScreenChange } = useDashboardScreenHistory();

  // The intro hero owns sign-in, the first full sync and onboarding, so it is
  // shown whenever there is no session yet — not only on a literal first run
  // (`showIntro`). "Get Started" therefore lands straight on it.
  const runIntro = props.hydrated !== false && (showIntro === true || (!isLoggedIn && !demoMode));

  // Once the hero has taken over it must not be yanked away mid-flight: the
  // first login flips `isLoggedIn`, which would otherwise swap the sync screen
  // for the dashboard. Only the hero's own completion hands control back.
  const [introActive, setIntroActive] = useState(false);
  useEffect(() => {
    if (runIntro) setIntroActive(true);
  }, [runIntro]);
  const showHero = runIntro || introActive;

  if (showHero) {
    return (
      <AppIntroExperience
        handleReloadRequest={props.handleReloadRequest}
        onOpenCommandPalette={props.onOpenCommandPalette}
        intro={props.intro}
        onFinished={() => setIntroActive(false)}
      />
    );
  }

  return (
    <>
      {/* One-shot New Year welcome — existing sessions only (this branch is
          past the intro hero, so first runs never see it). */}
      <NewYearGate enabled={isLoggedIn || demoMode} />
      {demoMode && (
        <div className="top-0 left-0 w-full bg-primary text-primary-foreground text-center py-2 text-sm font-medium">
          ℹ️ You are in Demo Mode. Data shown is for demonstration purposes only.
        </div>
      )}
      <DashboardContent
        demoMode={demoMode}
        handleLogOutRequest={props.handleLogOutRequest}
        handleReloadRequest={props.handleReloadRequest}
        loginToVTOP={props.loginToVTOP}
        handleLogin={props.handleLogin}
        onOpenCommandPalette={props.onOpenCommandPalette}
        onOpenShortcutsHelp={props.onOpenShortcutsHelp}
        onSystemBack={goBack}
        onCollapseScreenChange={collapseLastScreenChange}
        onRunSyncMode={props.onRunSyncMode}
      />
    </>
  );
}
