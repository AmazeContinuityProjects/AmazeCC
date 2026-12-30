"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowRight, Calendar, Heart, Moon, Sun } from "lucide-react";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";

/**
 * The below-the-fold landing (feature grid, predictor sandbox, showcase,
 * timeline, roadmap, FAQ) moved here from `LoginForm`. It stays behind a
 * dynamic import so a guest paints the hero above the fold first.
 */
const loadLandingSections = () => import("../landing/LandingSections");

const LandingSections = dynamic(loadLandingSections, {
  ssr: false,
  loading: () => <div className="h-64" aria-hidden="true" />,
});

const SECTIONS = [
  { id: "sec-problem", label: "The Challenge" },
  { id: "sec-features", label: "Modules" },
  { id: "sec-timeline", label: "Timeline" },
  { id: "sec-roadmap", label: "Roadmap" },
  { id: "sec-faq", label: "FAQ" },
];

interface GuestExperienceProps {
  onGetStarted: () => void;
  onTryDemo: () => void;
}

export default function GuestExperience({ onGetStarted, onTryDemo }: GuestExperienceProps) {
  const designSystemId = useDesignSystemId();
  const isUniCC = designSystemId === "minimalist";
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted ? (resolvedTheme ? resolvedTheme === "dark" : true) : true;
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Warm the below-the-fold chunk once the hero has painted and the main
    // thread is idle, so the first scroll doesn't wait on the network.
    const prefetch = () => {
      void loadLandingSections();
    };
    const supportsIdle = typeof window.requestIdleCallback === "function";
    if (supportsIdle) {
      const handle = window.requestIdleCallback(prefetch, { timeout: 1500 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const scrollToSection = (sectionId: string) => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <main className="relative flex min-h-screen flex-col overflow-x-hidden bg-slate-50 text-slate-950 selection:bg-indigo-500/30 dark:bg-background dark:text-white">
      <a
        href="#guest-hero"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-900 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <header
        className={`sticky top-0 z-50 flex h-16 shrink-0 items-center justify-between border-b px-5 transition-all duration-300 sm:px-8 ${
          isScrolled
            ? "border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-neutral-900 dark:bg-background/[0.82]"
            : "border-transparent bg-transparent"
        }`}
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex min-w-0 items-center gap-7">
          <a href="/" className="flex shrink-0 items-center gap-2.5 font-bold tracking-tight" aria-label="AmazeCC home">
            <img
              loading="eager"
              fetchPriority="high"
              src="/logo-64.png"
              alt=""
              width="32"
              height="32"
              decoding="async"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span>AmazeCC</span>
          </a>
          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-500 dark:text-gray-400 lg:flex">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollToSection(section.id)}
                className="transition-colors hover:text-slate-900 dark:hover:text-white"
              >
                {section.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <a
            href="/ffcs/"
            title="Open FFCS Planner without login"
            className="relative hit-expand flex items-center gap-1.5 rounded-lg border border-indigo-200/60 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700 dark:border-indigo-800/40 dark:bg-indigo-950/40 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            <Calendar size={13} />
            <span className="hidden sm:inline">FFCS Planner</span>
          </a>
        </div>
      </header>

      <section
        id="guest-hero"
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24"
      >
        {isUniCC ? (
          <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
            <h1 className="text-4xl font-bold tracking-tight text-text-heading">AmazeCC</h1>
            <p className="mt-3 text-base text-text-muted">Showing data from VTOP in a clean and simple way.</p>
            <div className="mt-8 w-full rounded-2xl border border-border-muted bg-surface p-6">
              <h2 className="text-xl font-bold text-text-heading">Login</h2>
              <p className="mt-1 text-xs text-text-muted">
                Sign in with your VTOP credentials — cached on this device.
              </p>
              <button
                type="button"
                onClick={onGetStarted}
                aria-label="Get Started — sign in with VTOP"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in with VTOP
                <ArrowRight size={16} />
              </button>
            </div>
            <p className="mt-5 text-xs text-text-muted">Not affiliated with VIT or VTOP. For educational use only.</p>
            <button type="button" onClick={onTryDemo} className="mt-4 text-sm font-medium text-primary hover:underline">
              Try the demo
            </button>
          </div>
        ) : (
          <div className="max-w-3xl">
            <h1 className="text-[32px] font-black leading-[1.15] tracking-tight text-balance">
              Your VIT life,
              <span className="block text-indigo-600 dark:text-indigo-300">all in one place.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-normal text-slate-600 dark:text-slate-300 text-pretty">
              Keep attendance, marks, schedules, campus services, and your FFCS plan together in one clear workspace.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              {/* Visible label is "Sign in with VTOP"; the aria alias keeps the
                primary action's accessible name descriptive for entry tests. */}
              <button
                type="button"
                onClick={onGetStarted}
                aria-label="Get Started — sign in with VTOP"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              >
                Sign in with VTOP
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={onTryDemo}
                className="min-h-11 rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 underline underline-offset-4 transition-colors hover:text-slate-950 dark:text-gray-300 dark:hover:text-white"
              >
                Try the demo
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("sec-features")}
                className="min-h-12 rounded-xl border border-transparent px-6 py-3 text-sm font-bold text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Explore features
              </button>
            </div>
            <p className="mt-3 min-h-5 text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
              Sign in with your VTOP credentials — cached on this device for a faster next sign-in.
            </p>

            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-6 border-t border-slate-200/50 pt-5 dark:border-neutral-900/50">
              {[
                { value: "30+", label: "Student tools" },
                { value: "10+", label: "Modules" },
                { value: "100%", label: "Free & local-first" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-xs font-bold uppercase text-slate-500 dark:text-gray-500">{stat.label}</dt>
                  <dd className="text-xl font-black tabular-nums text-slate-900 dark:text-white">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {!isUniCC && <LandingSections />}

      <footer className="border-t border-slate-200 bg-slate-100 px-6 py-8 text-center transition-colors dark:border-neutral-900 dark:bg-background/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-slate-500 dark:text-gray-500 md:flex-row">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">AmazeCC</span>
          </div>
          <div className="flex gap-4">
            <a href="/ffcs/" className="transition-colors hover:text-slate-900 dark:hover:text-white">
              FFCS Planner
            </a>
            <span className="text-slate-300 dark:text-neutral-800">•</span>
            <a href="/privacy/" className="transition-colors hover:text-slate-900 dark:hover:text-white">
              Privacy
            </a>
            <span className="text-slate-300 dark:text-neutral-800">•</span>
            <a href="/terms/" className="transition-colors hover:text-slate-900 dark:hover:text-white">
              Terms
            </a>
            <span className="text-slate-300 dark:text-neutral-800">•</span>
            <a
              href="https://github.com/AmazeContinuityProjects/AmazeCC"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              GitHub
            </a>
            <span className="text-slate-300 dark:text-neutral-800">•</span>
            <button
              type="button"
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="relative hit-expand flex min-h-9 items-center gap-1.5 rounded-lg px-2 py-1 font-semibold transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
              Theme
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            Made with <Heart size={10} className="inline shrink-0 fill-rose-500 text-rose-500" /> by students. Not
            affiliated with VIT or VTOP.
          </p>
        </div>
      </footer>
    </main>
  );
}
