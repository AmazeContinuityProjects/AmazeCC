"use client";

import { useMemo } from "react";
import { BookOpen, FlaskConical, Info, Layers } from "lucide-react";
import { EmptyPanel, ListRowText, ListShell, SectionHeader } from "../shared/primitives";
import {
  componentScore,
  creditWeightedTotal,
  embeddedSegments,
  groupAssessmentsByType,
  weightedTotal,
  weightedTotalDiffers,
} from "@/lib/gradeHistory";
import type { GradeItem } from "@/types/data/allgrades";

/** The marks behind a published grade, as VTOP lists them, and why they may not add up to its total. */
export default function PublishedBreakdown({ course, termMarks }: { course: GradeItem; termMarks?: any }) {
  // The published breakdown, regrouped by the "Mark Title" table each row came
  // from — theory, lab, component. The frozen legacy route strips `type`, so
  // this is null there and the flat list below stays as the fallback.
  const assessmentGroups = useMemo(() => groupAssessmentsByType(course.details ?? null), [course.details]);

  // Only that term's marks say how many credits each half carries.
  const segments = useMemo(() => embeddedSegments(course.courseCode ?? "", termMarks), [course.courseCode, termMarks]);

  // VTOP's own total for the course: each component's score weighted by its
  // credits, over the total credits. Credits come from the marks halves, so a
  // course whose marks cache is missing (or which splits into components the
  // halves cannot carry) resolves to null rather than to a wrong number.
  const componentBlend = useMemo(() => {
    if (!assessmentGroups) return null;
    const oneGroup = assessmentGroups.length === 1;
    const parts = assessmentGroups.map((group) => ({
      type: group.type,
      score: componentScore(group.assessments),
      credits: oneGroup
        ? 1
        : (segments?.find((s) => s.kind.toLowerCase() === group.type.toLowerCase())?.credits ?? null),
    }));
    return creditWeightedTotal(parts);
  }, [assessmentGroups, segments]);

  // Whether the breakdown reconciles with the recorded total. With groups the
  // credit-weighted blend is the comparison that means something — the flat
  // sum is out of 100 per table, not a predictor of the grade. A multi-
  // component breakdown without credits is unknowable and shows nothing.
  const grandTotalRaw = String(course.grandTotal ?? "").trim();
  const blendDelta = componentBlend != null && grandTotalRaw ? Math.abs(componentBlend - Number(grandTotalRaw)) : null;
  const showReconciliation =
    blendDelta != null ? blendDelta > 0.5 : assessmentGroups ? false : weightedTotalDiffers(course);

  return (
    <div className="space-y-3">
      {!course.details || course.details.length === 0 ? (
        <EmptyPanel
          variant="dashed"
          title="No assessment breakdown"
          description="VTOP published a final grade for this course without the per-assessment marks behind it."
        />
      ) : assessmentGroups ? (
        // VTOP publishes each segment (theory, lab, component) as its own
        // table; the AmazeCC route tags every row with the table it came
        // from. Read the split the way VTOP records it.
        <div className="space-y-4">
          {assessmentGroups.map((group) => {
            const lower = group.type.toLowerCase();
            const icon = /theory/.test(lower) ? BookOpen : /lab/.test(lower) ? FlaskConical : Layers;
            return (
              <div key={group.type} className="space-y-2">
                <SectionHeader icon={icon} title={`${group.type} assessments`} count={group.assessments.length} />
                <ListShell>
                  {group.assessments.map((d, i) => (
                    <AssessmentRow key={`${d.component}-${i}`} item={d} />
                  ))}
                </ListShell>
              </div>
            );
          })}
        </div>
      ) : (
        <ListShell>
          {byWeightage(course.details).map((d, i) => (
            <AssessmentRow key={`${d.component}-${i}`} item={d} />
          ))}
        </ListShell>
      )}

      {/* The assessments sum to a number, and that number is not always the
            one VTOP recorded. Saying so beats a reader adding up the column and
            concluding the app is wrong. */}
      {showReconciliation && (
        <p className="px-1 flex items-start gap-2 text-xs leading-relaxed text-warning-foreground font-medium">
          <Info className="h-3.5 w-3.5 shrink-0 mt-px" />
          {componentBlend != null ? (
            <>
              The breakdown&apos;s components blend to <span className="font-bold">{componentBlend.toFixed(2)}%</span>{" "}
              credit-weighted, while VTOP records {numOrDash(course.grandTotal)}%. The recorded total is shown here.
            </>
          ) : (
            <>
              These marks add up to {weightedTotal(course.details)?.toFixed(0)} of 100. VTOP&apos;s total (
              {numOrDash(course.grandTotal)}%) also counts marks it does not list, so that is the one shown.
            </>
          )}
        </p>
      )}
    </div>
  );
}

function numOrDash(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "—";
}

/**
 * Heaviest assessment first.
 *
 * This is the fallback for the flat list — used when no row carries a `type`
 * (the frozen legacy route behind api.uni-cc.site strips it). When it does, the
 * breakdown renders grouped by VTOP's Mark Title table instead — see
 * `groupAssessmentsByType` in `lib/gradeHistory.ts`.
 */
function byWeightage(details: NonNullable<GradeItem["details"]>) {
  return [...details].sort((a, b) => (Number(b.weightagePercent) || 0) - (Number(a.weightagePercent) || 0));
}

/** One published assessment — the row both the flat list and the grouped split render. */
function AssessmentRow({ item }: { item: NonNullable<GradeItem["details"]>[number] }) {
  return (
    <div className="flex items-center gap-3 py-2.5 px-4">
      <ListRowText title={item.component} subtitle={`${item.weightagePercent ?? "-"}% weightage`} />
      <span className="shrink-0 text-sm font-bold font-mono text-text-primary">
        {item.scoredMark ?? "-"}
        <span className="text-xs font-medium text-text-muted ml-0.5">/{item.maxMark ?? "-"}</span>
      </span>
    </div>
  );
}
