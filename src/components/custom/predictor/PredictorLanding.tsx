"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap, Layers, LogIn, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { openLoginSyncSession } from "@/lib/sync-engine/sync-session";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import { ListRowText, ListShell, SectionHeader } from "../shared/primitives";

const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-primary/90 active:scale-[0.98] text-primary-foreground font-bold px-7 py-3.5 text-sm shadow-xs transition-all cursor-pointer";
const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold px-6 py-3.5 text-sm border border-slate-200/80 dark:border-zinc-800 transition-all";

/**
 * The guest Grade Prediction Page.
 *
 * A sign-in landing, deliberately: cohort statistics and the semester's course
 * list are not public surface. It names the semester the predictor is pinned to
 * and what signing in unlocks, and pulls no data at all.
 */
export default function PredictorLanding() {
  const semester = PREDICTOR_PUBLIC_SEMESTER;

  return (
    <>
      <section className="relative overflow-hidden pt-10 sm:pt-16 pb-12 sm:pb-16 border-b border-slate-200/80 dark:border-white/[0.08]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-info/10 border border-info/20 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-info animate-pulse" />
            <span className="text-xs font-bold font-outfit text-info">
              {semester.label} · {semester.vtopId}
            </span>
          </div>

          <h1 className="text-2xl sm:text-[32px] font-black font-outfit tracking-tight text-slate-900 dark:text-white leading-[1.15] text-balance">
            Grade Prediction Page
            <br className="hidden sm:inline" />
            <span className="text-info"> {semester.friendlyName}</span>
          </h1>

          <p className="max-w-xl mx-auto text-sm sm:text-base text-slate-600 dark:text-zinc-300 leading-relaxed text-pretty">
            Sign in with VTOP to open the full predictor: your courses, the class curve behind each grade band, and the
            marks statistics AmazeCC and UniCC hold for your classes.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openLoginSyncSession()}
              className={`w-full sm:w-auto ${PRIMARY_BUTTON}`}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with VTOP</span>
            </button>
            <Link href="/" className={`w-full sm:w-auto ${SECONDARY_BUTTON}`}>
              <span>Open AmazeCC</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-4">
        <SectionHeader icon={Sparkles} title="What signing in opens" />
        <ListShell>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
              <GraduationCap className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Your courses, graded against the curve"
              subtitle="Every enrolled subject with its predicted band, what-if marks, and target-grade solver."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-500 border border-violet-500/20">
              <Layers className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Both stats sources, side by side"
              subtitle="AmazeCC's cohort aggregates and UniCC's class data for each of your classes - never one silently standing in for the other."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <RefreshCw className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Sync without leaving the page"
              subtitle="Refresh marks, attendance and cohort statistics from the source you pick, right here."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <ShieldCheck className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Anonymous by design"
              subtitle="Only class aggregates are shared. Individual marks are processed in memory and discarded - never stored against a student."
              wrapSubtitle
            />
          </div>
        </ListShell>

        <p className="px-1 text-xs font-medium text-pretty leading-relaxed text-slate-500 dark:text-zinc-400">
          Just a prediction. Grade bands come from class statistics and VIT&apos;s own grading rules, not from official
          results - your final grade may differ.
        </p>
      </main>
    </>
  );
}
