"use client";

import { useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { LogIn } from "lucide-react";
import { useAtomValue, useSetAtom } from "jotai";
import { credentialsAtom, demoModeAtom, isLoggedInAtom } from "@/store";
import ThemeToggle from "@/components/custom/ThemeToggle";
import BrandLogo from "@/components/custom/shared/BrandLogo";
import { useOverlayBackBoundary } from "@/lib/overlayStack";
import { trackScreenView } from "@/lib/posthog";
import AppHousing from "@/components/custom/app/AppHousing";
import { forgetStoredCredentials, SIGNED_OUT_EVENT } from "@/lib/forgetDevice";
import { openLoginSyncSession } from "@/lib/sync-engine/sync-session";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";

const PredictorLanding = dynamic(() => import("@/components/custom/predictor/PredictorLanding"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
      <span className="motion-safe:animate-pulse font-mono text-xs uppercase tracking-[0.06em] text-text-muted">
        Loading grade prediction…
      </span>
    </div>
  ),
});

const PredictorStudio = dynamic(() => import("@/components/custom/predictor/PredictorStudio"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
      <span className="motion-safe:animate-pulse font-mono text-xs uppercase tracking-[0.06em] text-text-muted">
        Opening your predictor…
      </span>
    </div>
  ),
});

/**
 * `/predictor` - the standalone Grade Prediction route.
 *
 * Friend Finder's two-sided shape: a guest sees the Grade Prediction Page for
 * the semester pinned in `PREDICTOR_PUBLIC_SEMESTER`; a signed-in student gets
 * the full predictor studio. `AppHousing` is what makes the signed-in half
 * share the main app's localStorage context (session hydration, sync bridge,
 * PostHog identity).
 */
export default function PredictorPageView() {
  useOverlayBackBoundary("predictor-route");
  const isLoggedIn = useAtomValue(isLoggedInAtom);
  const setIsLoggedIn = useSetAtom(isLoggedInAtom);
  const setDemoMode = useSetAtom(demoModeAtom);
  const setIDs = useSetAtom(credentialsAtom);

  useEffect(() => {
    trackScreenView("grade_prediction", isLoggedIn ? "dashboard" : "landing");
  }, [isLoggedIn]);

  // Same sign-out contract as Friend Finder: forget only the credentials, keep
  // everything the student built locally (tasks, saved plans, settings, theme),
  // and announce it so the app's own shell can return to its landing page.
  const handleLogout = () => {
    forgetStoredCredentials();
    setIsLoggedIn(false);
    setDemoMode(false);
    setIDs({ VtopUsername: "", VtopPassword: "", MoodleUsername: "", MoodlePassword: "" });
    try {
      document.documentElement.classList.remove("has-stored-session");
    } catch {}
    window.dispatchEvent(new CustomEvent(SIGNED_OUT_EVENT));
  };

  return (
    <AppHousing route="predictor" semester={PREDICTOR_PUBLIC_SEMESTER.vtopId}>
      <div className="min-h-[100dvh] w-full max-w-full overflow-x-clip bg-background text-text-primary flex flex-col">
        {/* Signed in, the predictor's own header is the only chrome (Friend
            Finder's shape). The brand bar belongs to the guest landing. */}
        {!isLoggedIn ? (
          <header
            className="brand-sidebar sticky top-0 z-40 border-b-3 border-border-ink"
            style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
          >
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
              <Link href="/" className="flex min-w-0 items-center gap-3" title="AmazeCC home" aria-label="AmazeCC home">
                <span className="sm:hidden">
                  <BrandLogo size="md" variant="mark" />
                </span>
                <span className="hidden sm:inline-flex">
                  <BrandLogo size="md" wordClassName="text-cream" />
                </span>
                <span className="rounded-[6px] border-2 border-obsidian bg-ochre px-1.5 py-0.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-obsidian">
                  Grade prediction
                </span>
                <span className="hidden md:inline-flex rounded-[6px] border-2 border-obsidian bg-sage px-1.5 py-0.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-obsidian">
                  {PREDICTOR_PUBLIC_SEMESTER.shortLabel}
                </span>
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => openLoginSyncSession()}
                  aria-label="Sign in with VTOP"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border-2 border-obsidian bg-cream px-3 font-mono text-xs font-bold uppercase tracking-[0.06em] text-obsidian shadow-brutal-sm brutal-press cursor-pointer"
                >
                  <LogIn size={14} aria-hidden />
                  <span className="hidden sm:inline">Sign in</span>
                </button>
                <ThemeToggle />
              </div>
            </div>
          </header>
        ) : null}

        {isLoggedIn ? (
          <main className="flex-1 w-full px-3 sm:px-6 py-4 sm:py-6 overflow-x-clip">
            <PredictorStudio onSignOut={handleLogout} />
          </main>
        ) : (
          <PredictorLanding />
        )}

        <footer className="border-t-3 border-border-ink bg-surface-secondary">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 font-mono text-xs sm:px-6">
            <p className="text-text-muted">{"AmazeCC grade prediction // a prediction, not an official result"}</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-4 font-semibold uppercase tracking-[0.06em]">
              {[
                ["AmazeCC", "/"],
                ["FFCS planner", "/ffcs"],
                ["Friend finder", "/friend-finder"],
                ["Privacy", "/privacy"],
                ["Terms", "/terms"],
              ].map(([label, href]) => (
                <Link key={href} href={href} className="text-text-primary underline-offset-4 hover:underline">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
      </div>
    </AppHousing>
  );
}
