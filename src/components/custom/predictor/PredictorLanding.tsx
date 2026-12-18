"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Layers, LogIn, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { openLoginSyncSession } from "@/lib/sync-engine/sync-session";
import { effectiveClassStats, type ClassStats } from "@/lib/gradeBoundaries";
import {
  PREDICTOR_PUBLIC_SEMESTER,
  chunkClassIds,
  courseLadder,
  courseTypeLabel,
  poolClassStats,
  summarizeSemester,
  type CourseGroup,
} from "@/lib/predictorSemester";
import { ListRowText, ListShell, SectionHeader, StatTile, ToneBadge } from "../shared/primitives";
import PredictorLadder from "./PredictorLadder";
import { useSemesterCatalog } from "./useSemesterCatalog";
import { useSemesterStats } from "./useSemesterStats";

const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-primary/90 active:scale-[0.98] text-primary-foreground font-bold px-7 py-3.5 text-sm shadow-xs transition-all cursor-pointer";
const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold px-6 py-3.5 text-sm border border-slate-200/80 dark:border-zinc-800 transition-all";

/**
 * The guest Grade Prediction Page for the semester pinned in
 * `PREDICTOR_PUBLIC_SEMESTER`.
 *
 * Friend Finder's guest shape, not its content: it is a landing page that
 * shows the real numbers of the semester it describes (catalog counts, synced
 * class statistics, one working ladder) and asks the visitor to sign in for
 * the whole predictor. Nothing here is mocked up when the data is available;
 * an empty class simply says so.
 */
export default function PredictorLanding() {
  const semester = PREDICTOR_PUBLIC_SEMESTER;
  const { catalog } = useSemesterCatalog(semester.ffcsId);
  const chunks = useMemo(() => chunkClassIds(catalog?.classIds ?? []), [catalog]);
  const stats = useSemesterStats(chunks, semester.vtopId);

  const snapshot = useMemo(
    () => (catalog ? summarizeSemester(catalog.courses, stats.byClass) : null),
    [catalog, stats.byClass],
  );

  const preview = useMemo<{ course: CourseGroup; pooled: ClassStats | null } | null>(() => {
    if (!catalog) return null;
    let best: { course: CourseGroup; pooled: ClassStats } | null = null;
    for (const course of catalog.courses) {
      const pooled = poolClassStats(course.sections.map((section) => stats.byClass[section.classId]));
      if (!pooled) continue;
      if (!best || pooled.count > best.pooled.count) best = { course, pooled };
    }
    if (best) return best;
    const fallback = [...catalog.courses].sort((a, b) => b.sections.length - a.sections.length)[0];
    return fallback ? { course: fallback, pooled: null } : null;
  }, [catalog, stats.byClass]);

  const boundaries = useMemo(
    () => (preview ? courseLadder(preview.pooled, preview.course.type) : courseLadder(null, "")),
    [preview],
  );
  const effective = effectiveClassStats(preview?.pooled ?? null);
  const statsPending = stats.totalChunks > 0 && stats.isFetching;
  const statsUnavailable = stats.totalChunks > 0 && stats.failedChunks === stats.totalChunks;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-10 sm:pt-16 pb-12 sm:pb-16 border-b border-slate-200/80 dark:border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-6">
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

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-slate-600 dark:text-zinc-300 leading-relaxed text-pretty">
            Every course of {semester.label}, the class curve behind it, and the grade each score would earn. Sign in
            with VTOP to open the full predictor with your own marks.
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
            <a href="#how-it-works" className={`w-full sm:w-auto ${SECONDARY_BUTTON}`}>
              <BookOpen className="w-4 h-4 text-info" />
              <span>How prediction works</span>
            </a>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        {/* ── Live semester snapshot ─────────────────────────────────── */}
        <section className="space-y-4">
          <SectionHeader
            icon={Layers}
            title="The Fall semester, right now"
            right={
              <ToneBadge tone={statsUnavailable ? "amber" : statsPending ? "cyan" : "emerald"}>
                {statsUnavailable ? "Stats unavailable" : statsPending ? "Loading stats" : "Live"}
              </ToneBadge>
            }
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label="Courses"
              value={snapshot ? snapshot.courseCount.toLocaleString() : "…"}
              sub="distinct course codes"
              tone="indigo"
            />
            <StatTile
              label="Sections"
              value={snapshot ? snapshot.sectionCount.toLocaleString() : "…"}
              sub="registration classes"
              tone="cyan"
            />
            <StatTile
              label="Sections with marks"
              value={snapshot && !statsPending ? snapshot.sectionsWithData.toLocaleString() : "…"}
              sub="synced by students"
              tone="emerald"
            />
            <StatTile
              label="Median class mean"
              value={
                snapshot && !statsPending && snapshot.medianClassMean !== null
                  ? `${snapshot.medianClassMean.toFixed(1)}%`
                  : "…"
              }
              sub="where the middle class sits"
              tone="amber"
            />
          </div>
        </section>

        {/* ── One live ladder ──────────────────────────────────────── */}
        <section className="space-y-4">
          <SectionHeader
            icon={GraduationCap}
            title="Try one course"
            right={<ToneBadge tone="violet">Live preview</ToneBadge>}
          />

          <div className="rounded-[24px] border border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-zinc-900/90 p-5 sm:p-6 space-y-4">
            {preview ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-outfit font-black text-lg text-slate-900 dark:text-white">
                        {preview.course.code}
                      </span>
                      <ToneBadge tone="zinc">{courseTypeLabel(preview.course.type) || "Type not listed"}</ToneBadge>
                      <ToneBadge tone="indigo">{preview.course.credits || "?"} cr</ToneBadge>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-zinc-300 mt-0.5">
                      {preview.course.title || "Course title not listed"}
                    </p>
                  </div>
                  {preview.pooled ? (
                    <ToneBadge tone="emerald">
                      μ {preview.pooled.mean.toFixed(1)} · σ {preview.pooled.sd.toFixed(1)} · n {preview.pooled.count}
                    </ToneBadge>
                  ) : (
                    <ToneBadge tone="zinc">No class data yet</ToneBadge>
                  )}
                </div>

                <PredictorLadder boundaries={boundaries} stats={effective} />

                <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium leading-relaxed">
                  {preview.pooled
                    ? `Pooled from ${preview.course.sections.length} registration sections of this course, using the marks students synced.`
                    : "No class of this course has synced a mark yet, so the fixed ladder is shown. It becomes the class curve once the sample is large enough."}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-zinc-400 animate-pulse">Loading the Fall catalog…</p>
            )}
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────────── */}
        <section id="how-it-works" className="space-y-4 scroll-mt-24">
          <SectionHeader icon={Sparkles} title="How prediction works" />
          <ListShell>
            <div className="flex items-start gap-3 py-3 px-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                <LogIn className="w-4.5 h-4.5" />
              </span>
              <ListRowText
                title="Sign in once"
                subtitle="The page reads the same localStorage context as the AmazeCC app - your synced marks, saved regimens and target scores - so nothing has to be re-entered."
                wrapSubtitle
              />
            </div>
            <div className="flex items-start gap-3 py-3 px-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                <GraduationCap className="w-4.5 h-4.5" />
              </span>
              <ListRowText
                title="Pick from every course"
                subtitle={`All ${snapshot?.courseCount ?? ""} course codes of ${semester.label}, each with every registration section, searchable by code, title or faculty.`}
                wrapSubtitle
              />
            </div>
            <div className="flex items-start gap-3 py-3 px-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                <TrendingUp className="w-4.5 h-4.5" />
              </span>
              <ListRowText
                title="Read the curve"
                subtitle="Class mean and σ pool across sections into the S-F ladder, and the what-if mark shows exactly where a score lands."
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
        </section>

        {/* ── Close ─────────────────────────────────────────────────── */}
        <section className="rounded-[32px] card-surface border border-border-strong p-8 sm:p-10 text-center space-y-4">
          <h2 className="text-2xl font-black font-outfit tracking-tight text-slate-900 dark:text-white text-balance">
            Open the full predictor
          </h2>
          <p className="max-w-xl mx-auto text-xs sm:text-sm text-slate-600 dark:text-zinc-400 text-pretty">
            Your enrolled courses, the whole {semester.shortLabel} catalog, and the same grade engine the AmazeCC app
            uses - on one page.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => openLoginSyncSession()}
              className={`w-full sm:w-auto ${PRIMARY_BUTTON}`}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with VTOP</span>
            </button>
            <Link href="/ffcs" className={`w-full sm:w-auto ${SECONDARY_BUTTON}`}>
              <span>Plan a timetable</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
