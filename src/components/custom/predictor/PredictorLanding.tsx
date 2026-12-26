"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap, Layers, LogIn, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { openLoginSyncSession } from "@/lib/sync-engine/sync-session";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import { ListRowText, ListShell, SectionHeader } from "../shared/primitives";
import { ICON_WELL, TONE_ICON_TILE } from "@/lib/uiTokens";

const PRIMARY_BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-6 font-mono text-sm font-bold uppercase tracking-[0.06em] text-primary-foreground shadow-brutal-md brutal-press cursor-pointer";
const SECONDARY_BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-6 font-mono text-sm font-bold uppercase tracking-[0.06em] text-text-primary shadow-brutal-sm brutal-press";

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
      <section className="pt-10 sm:pt-16 pb-12 sm:pb-16 border-b-2 border-border-ink">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <div className="inline-flex items-center rounded-[6px] border-2 border-border-ink bg-secondary px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.06em] text-secondary-foreground">
            {semester.label} {"//"} {semester.vtopId}
          </div>

          <h1 className="font-display text-[28px] sm:text-4xl font-bold uppercase tracking-tight text-text-heading leading-[1.1] text-balance">
            Grade Prediction Page
            <br className="hidden sm:inline" />
            <span className="text-hero"> {semester.friendlyName}</span>
          </h1>

          <p className="max-w-xl mx-auto text-base text-text-muted leading-relaxed text-pretty">
            Sign in with VTOP to open the full predictor: your courses, the class curve behind each grade band, and the
            marks statistics AmazeCC and UniCC hold for your classes.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openLoginSyncSession()}
              className={`w-full sm:w-auto ${PRIMARY_BUTTON}`}
            >
              <LogIn className="w-4 h-4" aria-hidden />
              <span>Sign in with VTOP</span>
            </button>
            <Link href="/" className={`w-full sm:w-auto ${SECONDARY_BUTTON}`}>
              <span>Open AmazeCC</span>
              <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-4">
        <SectionHeader icon={Sparkles} title="What signing in opens" />
        <ListShell>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className={`${ICON_WELL} ${TONE_ICON_TILE.indigo}`}>
              <GraduationCap className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Your courses, graded against the curve"
              subtitle="Every enrolled subject with its predicted band, what-if marks, and target-grade solver."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className={`${ICON_WELL} ${TONE_ICON_TILE.violet}`}>
              <Layers className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Both stats sources, side by side"
              subtitle="AmazeCC's cohort aggregates and UniCC's class data for each of your classes - never one silently standing in for the other."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className={`${ICON_WELL} ${TONE_ICON_TILE.emerald}`}>
              <RefreshCw className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Sync without leaving the page"
              subtitle="Refresh marks, attendance and cohort statistics from the source you pick, right here."
              wrapSubtitle
            />
          </div>
          <div className="flex items-start gap-3 py-3 px-4">
            <span className={`${ICON_WELL} ${TONE_ICON_TILE.amber}`}>
              <ShieldCheck className="w-4.5 h-4.5" />
            </span>
            <ListRowText
              title="Anonymous by design"
              subtitle="Only class aggregates are shared. Individual marks are processed in memory and discarded - never stored against a student."
              wrapSubtitle
            />
          </div>
        </ListShell>

        <p className="px-1 text-xs font-medium text-pretty leading-relaxed text-text-muted">
          Just a prediction. Grade bands come from class statistics and VIT&apos;s own grading rules, not from official
          results - your final grade may differ.
        </p>
      </main>
    </>
  );
}
