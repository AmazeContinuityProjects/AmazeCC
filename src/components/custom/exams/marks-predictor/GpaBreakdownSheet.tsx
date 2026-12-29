"use client";

import { Calculator, GraduationCap } from "lucide-react";
import BottomSheet from "../../shared/BottomSheet";
import { gradePoints, toneForGrade } from "@/lib/gradeHistory";
import type { GpaBreakdown } from "@/lib/predictorGpa";
import type { CoursePredictionResult } from "@/lib/marksPredictor";
import { ListRowText, ListShell, SectionHeader, ToneBadge } from "../../shared/primitives";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";

/**
 * What the SGPA / CGPA tiles are made of, opened by tapping them.
 *
 * The numbers are the same `predictGpa` result the tile shows - nothing is
 * recomputed here - and the formulas are the ones that function actually
 * implements: a credit-weighted mean for SGPA, and the published-CGPA anchor
 * blended by credits for CGPA. Per-subject rows show the letters each reading
 * priced, so a surprising GPA can be traced to the subject that caused it.
 */
export default function GpaBreakdownSheet({
  kind,
  gpa,
  cumulative,
  courses,
  onClose,
}: {
  kind: "sgpa" | "cgpa";
  gpa: GpaBreakdown;
  /** The VTOP CGPA payload the projection anchors on (`marksData.cgpa`). */
  cumulative: { cgpa?: unknown; creditsEarned?: unknown } | null;
  courses: Array<{ course: EnrolledCourseItem; prediction: CoursePredictionResult; ignored: boolean }>;
  onClose: () => void;
}) {
  const isSgpa = kind === "sgpa";
  const anchorCgpa = Number(cumulative?.cgpa);
  const hasAnchor = Number.isFinite(anchorCgpa) && anchorCgpa > 0 && gpa.cumulativeCredits > 0;
  const value = isSgpa ? gpa.optimalSgpa : gpa.optimalCgpa;
  const delta = gpa.optimalCgpa === null ? null : gpa.optimalCgpa - (hasAnchor ? anchorCgpa : gpa.optimalCgpa);

  const counted = courses.filter(
    (item) =>
      !item.ignored &&
      (item.course.releasedGrade || (isSgpa ? item.prediction.optimalGrade : item.prediction.maximisableGrade)),
  );

  const keyRows = isSgpa
    ? [
        { label: "Optimal", value: gpa.optimalSgpa.toFixed(2) },
        { label: "Maximisable", value: gpa.maximisableSgpa.toFixed(2) },
        { label: "Graded credits", value: `${gpa.optimalCredits} / ${gpa.semesterCredits}` },
        { label: "Subjects counted", value: `${counted.length} / ${courses.length}` },
      ]
    : [
        { label: "Anchor (VTOP)", value: hasAnchor ? anchorCgpa.toFixed(2) : "—" },
        { label: "Anchor credits", value: String(gpa.cumulativeCredits) },
        { label: "Semester graded", value: `${gpa.cgpaCredits} cr · ${gpa.cgpaSgpa.toFixed(2)}` },
        { label: "Most desirable", value: gpa.desirableCgpa === null ? "—" : gpa.desirableCgpa.toFixed(2) },
        {
          label: "Move from anchor",
          value: delta === null || !hasAnchor ? "—" : `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`,
        },
      ];

  return (
    <BottomSheet
      onClose={onClose}
      overlayId={`predictor-gpa-${kind}`}
      placement="bottom-center"
      maxWidth="max-w-md"
      title={isSgpa ? "SGPA breakdown" : "CGPA breakdown"}
      subtitle={isSgpa ? "This semester, credit-weighted" : "This semester projected onto your cumulative CGPA"}
      icon={<Calculator className="w-4 h-4" />}
      accent="bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
    >
      <div className="space-y-4 px-1 pt-1">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-outfit">
              {isSgpa ? "SGPA projected" : "CGPA projected"}
            </p>
            <p className="text-[32px] font-black font-outfit tracking-tight leading-none text-text-heading dark:text-white tabular-nums">
              {value === null ? "—" : value.toFixed(2)}
            </p>
          </div>
          <ToneBadge tone="indigo">
            {isSgpa ? `${gpa.optimalCredits} cr` : hasAnchor ? "Projected" : "No anchor"}
          </ToneBadge>
        </div>

        <ListShell>
          {keyRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="text-xs font-bold text-text-secondary dark:text-text-muted">{row.label}</span>
              <span className="text-sm font-black font-outfit text-text-heading dark:text-white tabular-nums">
                {row.value}
              </span>
            </div>
          ))}
        </ListShell>

        <div className="rounded-2xl border border-border-muted dark:border-border bg-surface-secondary p-3.5 space-y-1.5">
          <p className="text-xs font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-outfit">
            How it is calculated
          </p>
          <p className="text-xs font-medium leading-relaxed text-text-secondary dark:text-text-muted">
            {isSgpa
              ? "SGPA = Σ(grade points × credits) / Σ credits, over the subjects whose pace grade exists. Ignored subjects are left out, and a subject with no mark yet contributes nothing."
              : "CGPA = (anchor credits × anchor CGPA + graded credits × SGPA) / (anchor credits + graded credits). The anchor is the CGPA VTOP published; the semester side is this page's SGPA."}
          </p>
          {!isSgpa && hasAnchor && gpa.optimalCgpa !== null ? (
            <p className="text-xs font-bold text-text-heading dark:text-zinc-200 tabular-nums break-words">
              ({gpa.cumulativeCredits} × {anchorCgpa.toFixed(2)} + {gpa.cgpaCredits} × {gpa.cgpaSgpa.toFixed(2)}) /{" "}
              {gpa.cumulativeCredits + gpa.cgpaCredits} = {gpa.optimalCgpa.toFixed(2)}
            </p>
          ) : null}
          {!isSgpa && gpa.optimalCgpaIsAnchor ? (
            <p className="text-xs font-medium text-text-muted dark:text-zinc-500">
              The anchor is shown untouched — no subject outside it has a grade yet.
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <SectionHeader icon={GraduationCap} title="Per subject" count={courses.length} />
          <ListShell>
            {courses.map(({ course, prediction, ignored }) => {
              // Both readings of the subject: where the pace lands now, and
              // the ceiling; the points are the ceiling's, the pair the tiles
              // aggregate.
              const released = course.releasedGrade?.letter;
              const pace = released ?? prediction.optimalGrade?.letter ?? "–";
              const ceiling = released ?? prediction.maximisableGrade.letter;
              const points = gradePoints(ceiling);
              return (
                <div
                  key={course.courseCode}
                  className={`flex items-center gap-3 px-4 py-2.5 ${ignored ? "opacity-55" : ""}`}
                >
                  <ListRowText title={course.courseTitle} subtitle={`${course.courseCode} · ${course.credits} cr`} />
                  <span className="flex items-center gap-1.5 shrink-0">
                    {ignored ? (
                      <ToneBadge tone="zinc" size="sm">
                        Ignored
                      </ToneBadge>
                    ) : null}
                    <ToneBadge tone={toneForGrade(ceiling)} size="sm">
                      {released ? `Released ${released}` : `${pace} → ${ceiling}`}
                      {points === null ? "" : ` · ${points}`}
                    </ToneBadge>
                  </span>
                </div>
              );
            })}
          </ListShell>
        </div>
      </div>
    </BottomSheet>
  );
}
