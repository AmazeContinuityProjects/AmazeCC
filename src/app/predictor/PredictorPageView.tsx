"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { LayoutDashboard, LogIn, LogOut } from "lucide-react";
import { useAtomValue, useSetAtom } from "jotai";
import { credentialsAtom, demoModeAtom, isLoggedInAtom } from "@/store";
import ThemeToggle from "@/components/custom/ThemeToggle";
import { getAssetPath } from "@/lib/utils";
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
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading Grade Prediction…</span>
    </div>
  ),
});

const PredictorStudio = dynamic(() => import("@/components/custom/predictor/PredictorStudio"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Opening your predictor…</span>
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
      <div className="min-h-[100dvh] w-full max-w-full overflow-x-clip bg-slate-50 text-slate-800 dark:bg-background dark:text-gray-100 flex flex-col font-sans transition-colors duration-300">
        {/* Signed in, the predictor's own header is the only chrome (Friend
            Finder's shape). The marketing nav belongs to the guest landing. */}
        {!isLoggedIn ? (
          <nav
            className="w-full bg-white/85 dark:bg-background/85 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] sticky top-0 z-40 transition-colors"
            style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Link
                  href="/"
                  className="flex items-center gap-2.5 group transition-transform active:scale-95"
                  title="AmazeCC Home"
                >
                  <Image
                    src={getAssetPath("/favicon/favicon.svg")}
                    alt="AmazeCC"
                    width={32}
                    height={32}
                    className="h-8 w-8 object-contain"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-base sm:text-xl font-black tracking-tight font-outfit text-zinc-900 dark:text-white">
                      <span className="hidden sm:inline">AmazeCC </span>
                      <span className="text-info">Grade Prediction</span>
                    </span>
                    <span className="hidden md:inline-flex items-center text-xs font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                      {PREDICTOR_PUBLIC_SEMESTER.shortLabel}
                    </span>
                  </div>
                </Link>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {isLoggedIn ? (
                  <>
                    <Link
                      href="/"
                      title="Open AmazeCC"
                      aria-label="Open AmazeCC"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-200 hover:text-info transition-colors p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-800 shadow-2xs active:scale-95"
                    >
                      <LayoutDashboard size={14} className="shrink-0" />
                      <span className="hidden sm:inline">Open AmazeCC</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      title="Sign out"
                      aria-label="Sign out"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-200 hover:text-red-500 transition-colors p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-800 shadow-2xs active:scale-95 cursor-pointer"
                    >
                      <LogOut size={14} className="shrink-0" />
                      <span className="hidden sm:inline">Sign out</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => openLoginSyncSession()}
                    title="Login with VTOP"
                    aria-label="Login with VTOP"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-200 hover:text-info transition-colors p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-800 shadow-2xs active:scale-95 cursor-pointer"
                  >
                    <LogIn size={14} className="shrink-0" />
                    <span className="hidden sm:inline">Login with VTOP</span>
                  </button>
                )}
                <ThemeToggle />
              </div>
            </div>
          </nav>
        ) : null}

        {isLoggedIn ? (
          <main className="flex-1 w-full px-3 sm:px-6 py-4 sm:py-6 overflow-x-clip">
            <PredictorStudio onSignOut={handleLogout} />
          </main>
        ) : (
          <PredictorLanding />
        )}

        <footer className="border-t border-slate-200/80 dark:border-white/[0.08] py-6 text-center text-xs text-slate-500 dark:text-gray-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-4">
            <p>© {new Date().getFullYear()} Amaze Continuity Projects. Independent Student Grade Tools.</p>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <Link href="/" className="hover:text-info transition-colors">
                Home
              </Link>
              <Link href="/ffcs" className="hover:text-info transition-colors">
                FFCS Planner
              </Link>
              <Link href="/friend-finder" className="hover:text-info transition-colors">
                Friend Finder
              </Link>
              <Link href="/privacy" className="hover:text-info transition-colors">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-info transition-colors">
                Terms
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </AppHousing>
  );
}
