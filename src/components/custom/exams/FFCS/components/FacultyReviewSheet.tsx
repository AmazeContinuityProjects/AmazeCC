"use client";

import { useEffect, useState } from "react";
import { ExternalLink, ThumbsUp, ThumbsDown, Sparkles, GraduationCap, AlertTriangle, Loader2 } from "lucide-react";
import BottomSheet from "../../../shared/BottomSheet";
import {
  useVitfacEnabled,
  useVitfacReview,
  getFacultyProfileBundle,
  getVitfacProfileUrl,
  type VitfacProfileBundle,
} from "@/lib/vitfacService";
import { FacultyAvatar } from "./FacultyAvatar";

// The avatar / review-pill / initials helpers live in `FacultyAvatar` so
// routes can render them inline without pulling this sheet into their
// initial JS bundle. Re-exported here so existing importers keep working.
export { FacultyAvatar, VitfacReviewPill, getFacultyInitials } from "./FacultyAvatar";
export type { FacultyAvatarProps } from "./FacultyAvatar";

export interface FacultyReviewSheetProps {
  open: boolean;
  onClose: () => void;
  facultyName: string;
  employeeId?: string;
  courseCode?: string;
}

/**
 * The review pane's rung on the z-index ladder.
 *
 * It is summoned by vitfac pills that live inside almost every surface of the
 * FFCS screens: the planner's page, its slot-search sheet (z-400), its
 * variant-search sheet (z-500), the "Switch Faculty" pane (z-455) that lists
 * the other courses' offerings for a slot, the faculty-schedule modal (z-300
 * with a z-455 swap sheet inside), and the auto-generator's sheets (z-210 to
 * z-300). A fixed z-320 left the review pane *behind* whichever higher pane
 * summoned it, so the tap looked dead. It now sits above the whole sheet
 * ladder, which tops out at the z-600 Advanced Course Linker, and below the
 * command palette (z-9999). Nothing can be summoned over it while it is open:
 * its backdrop blocks the surface beneath, and system back pops the top
 * overlay — this pane — first.
 */
const REVIEW_PANEL_Z = 650;
const REVIEW_BACKDROP_Z = 645;

export default function FacultyReviewSheet({
  open,
  onClose,
  facultyName,
  employeeId,
  courseCode,
}: FacultyReviewSheetProps) {
  const { review, loading } = useVitfacReview(employeeId, facultyName);
  const vitfacEnabled = useVitfacEnabled();
  const [bundle, setBundle] = useState<VitfacProfileBundle | null>(null);
  const [, setLoadingBundle] = useState(false);
  const [activeCourseFilter, setActiveCourseFilter] = useState<string>("global");

  useEffect(() => {
    // Off means no profile-bundle request either — the pane can't render
    // anyway (see the guard below), so don't pay for data it would show.
    if (!open || !vitfacEnabled) {
      setBundle(null);
      setActiveCourseFilter("global");
      return;
    }

    if (courseCode) {
      setActiveCourseFilter(courseCode.toUpperCase());
    } else {
      setActiveCourseFilter("global");
    }

    const targetId = review?.id || employeeId;
    if (targetId) {
      setLoadingBundle(true);
      getFacultyProfileBundle(targetId)
        .then((b) => {
          if (b) setBundle(b);
        })
        .finally(() => setLoadingBundle(false));
    }
  }, [open, review?.id, employeeId, courseCode, vitfacEnabled]);

  if (!vitfacEnabled || !open) return null;

  const prof = bundle?.prof || review;
  const profileUrl = prof?.id || employeeId ? getVitfacProfileUrl(prof?.id || employeeId!) : "https://vitfac.pages.dev";

  const availableCourses = bundle?.courseStats?.courses || [];
  const selectedCourseStat =
    activeCourseFilter !== "global"
      ? availableCourses.find((c) => c.code.toUpperCase() === activeCourseFilter.toUpperCase())
      : null;

  // Harmonize stats: prioritize course selection -> global courseStats -> prof summary
  const activeStats = selectedCourseStat || bundle?.courseStats?.global || null;

  const wPct = activeStats?.wPct ?? prof?.wPct ?? 0;
  const reviewsCount = activeStats?.reviews ?? prof?.reviews ?? 0;
  const wCount = Math.round((wPct / 100) * reviewsCount);
  const lCount = Math.max(0, reviewsCount - wCount);

  const lecture = activeStats?.metrics?.lecture ?? prof?.metrics?.lecture ?? 0;
  const da = activeStats?.metrics?.da ?? prof?.metrics?.da ?? 0;
  const vibe = activeStats?.metrics?.vibe ?? prof?.metrics?.vibe ?? 0;

  const greenLore = activeStats?.lore?.green ?? prof?.lore?.green ?? [];
  const redLore = activeStats?.lore?.red ?? prof?.lore?.red ?? [];

  // Courses with no reviews made a row of "(0)" chips that ran off the edge.
  const reviewedCourses = availableCourses.filter((c) => (c.reviews ?? 0) > 0);

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="vitfac-review-sheet"
      maxWidth="max-w-lg"
      panelZIndex={REVIEW_PANEL_Z}
      backdropZIndex={REVIEW_BACKDROP_Z}
      contentClassName="space-y-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border-muted pb-4">
        {/* min-w-0 + flex-1: a long name wraps instead of running under the
            vitfac pill (owner). */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <FacultyAvatar
            employeeId={prof?.employeeId || employeeId}
            name={prof?.name || facultyName}
            fallbackImageUrl={prof?.image ? `data:image/jpeg;base64,${prof.image}` : prof?.image_url || null}
            size="lg"
            tone="amber"
          />
          <div className="min-w-0">
            <h3 className="font-display font-bold text-lg text-text-heading leading-tight line-clamp-2 break-words">
              {prof?.name || facultyName}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {prof?.designation ? `${prof.designation} · ` : ""}
              {prof?.dept || (employeeId ? `ERP: ${employeeId}` : "Faculty")}
            </p>
          </div>
        </div>

        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-strong bg-surface hover:bg-surface-secondary text-text-heading text-xs font-semibold transition-colors shrink-0"
        >
          <span>vitfac</span>
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
        </a>
      </div>

      {loading && !prof ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin text-warning-foreground" />
          <span className="text-xs">Loading faculty reviews…</span>
        </div>
      ) : !prof || reviewsCount === 0 ? (
        <div className="py-8 text-center bg-surface-secondary/20 rounded-2xl border border-dashed border-border-strong p-6">
          <GraduationCap className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
          <p className="text-sm font-semibold text-text-heading">No reviews yet on vitfac</p>
          <p className="text-pretty text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
            This faculty has not received any reviews yet on vitfac.pages.dev.
          </p>
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-warning-foreground font-bold hover:underline mt-4"
          >
            Be the first to review on vitfac <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      ) : (
        <>
          {/* Subject Filter Bar (matching vitfac subject toggle) */}
          {reviewedCourses.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-label flex items-center justify-between text-xs font-bold text-muted-foreground">
                <span>Filter by Course</span>
                {selectedCourseStat && (
                  <span className="text-warning-foreground font-semibold lowercase">
                    showing {selectedCourseStat.code} stats
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCourseFilter("global")}
                  className={`min-h-9 px-2.5 py-1 rounded-[8px] font-mono text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeCourseFilter === "global"
                      ? "border-2 border-border-ink bg-secondary text-secondary-foreground font-bold shadow-brutal-sm"
                      : "border border-border-muted bg-surface text-text-muted hover:text-text-heading"
                  }`}
                >
                  All Courses ({bundle?.courseStats?.global?.reviews ?? reviewsCount})
                </button>
                {reviewedCourses.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setActiveCourseFilter(c.code)}
                    className={`min-h-9 px-2.5 py-1 rounded-[8px] font-mono text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      activeCourseFilter.toUpperCase() === c.code.toUpperCase()
                        ? "border-2 border-border-ink bg-secondary text-secondary-foreground font-bold shadow-brutal-sm"
                        : "border border-border-muted bg-surface text-text-muted hover:text-text-heading"
                    }`}
                  >
                    {c.code} ({c.reviews})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Win / Loss Rating Hero */}
          <div className="bg-surface rounded-[14px] border-2 border-border-ink p-4 shadow-brutal-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-label text-xs font-bold text-muted-foreground">Community Rating</span>
              <span className="text-xs font-medium text-muted-foreground">
                {reviewsCount} {reviewsCount === 1 ? "student review" : "student reviews"}
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`text-3xl font-bold font-display tabular-nums ${
                    wPct >= 70
                      ? "text-success-foreground"
                      : wPct >= 40
                        ? "text-warning-foreground"
                        : "text-danger-foreground"
                  }`}
                >
                  {wPct}%
                </span>
                <span className="text-sm font-bold text-text-heading">Win Rate</span>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="text-success-foreground flex items-center gap-1">
                  <ThumbsUp className="w-3.5 h-3.5" /> {wCount} W
                </span>
                <span className="text-danger-foreground flex items-center gap-1">
                  <ThumbsDown className="w-3.5 h-3.5" /> {lCount} L
                </span>
              </div>
            </div>

            {/* Progress split bar */}
            <div className="w-full h-2.5 rounded-full bg-danger-surface overflow-hidden flex">
              <div className="h-full bg-mint transition-all duration-500" style={{ width: `${wPct}%` }} />
            </div>
          </div>

          {/* Scores: one row inside the rating card's family, no separate
              bordered tiles (team review: repeated cards). */}
          <dl className="grid grid-cols-3 divide-x divide-border-muted rounded-[14px] bg-surface-secondary py-3 text-center">
            {[
              { label: "Lecture", v: lecture },
              { label: "DA marks", v: da },
              { label: "Vibe", v: vibe },
            ].map((m) => (
              <div key={m.label} className="px-2">
                <dd className="font-display text-lg font-bold tabular-nums text-text-heading">
                  {m.v ? m.v.toFixed(1) : "—"}
                  <span className="text-xs font-normal text-text-muted">/5</span>
                </dd>
                <dt className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                  {m.label}
                </dt>
              </div>
            ))}
          </dl>

          {/* Green Flags */}
          {greenLore.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-label text-xs font-bold text-success-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Green Flags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {greenLore.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-success-surface text-success-foreground text-xs font-medium"
                  >
                    <span>{item.text}</span>
                    <span className="text-xs font-bold opacity-80">+{item.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Red Flags */}
          {redLore.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-label text-xs font-bold text-danger-foreground flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Red Flags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {redLore.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-danger-surface text-danger-foreground text-xs font-medium"
                  >
                    <span>{item.text}</span>
                    <span className="text-xs font-bold opacity-80">+{item.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Courses Taught */}
          {prof.courses && prof.courses.length > 0 && (
            <div className="space-y-1.5 pt-3 border-t border-border-muted">
              <div className="font-label text-xs font-bold text-muted-foreground">Known Courses</div>
              <p className="font-mono text-xs leading-relaxed text-text-muted">
                {prof.courses.map((c, i) => (
                  <span key={c}>
                    {i > 0 ? " · " : ""}
                    <span
                      className={
                        courseCode && c.toUpperCase().includes(courseCode.toUpperCase())
                          ? "font-bold text-text-heading"
                          : undefined
                      }
                    >
                      {c}
                    </span>
                  </span>
                ))}
              </p>
            </div>
          )}
        </>
      )}

      {/* Footer attribution & review CTA */}
      <div className="pt-3 border-t border-border-strong/30 flex flex-col items-center gap-2.5">
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-success-surface hover:bg-success-surface text-success-foreground border border-border-ink text-xs font-bold transition-all shadow-xs"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Leave a Review for this Faculty on vitfac.pages.dev</span>
        </a>
        <div className="text-xs text-muted-foreground/70 text-center leading-relaxed">
          <p>
            Disclaimer: Ratings and reviews are sourced from a third-party platform (
            <a
              href="https://vitfac.pages.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-success-foreground hover:underline font-semibold"
            >
              vitfac.pages.dev
            </a>
            ). AmazeCC does not create, endorse, or verify these opinions; we provide this integration solely as a
            viewer for student convenience.
          </p>
        </div>
      </div>
    </BottomSheet>
  );
}
