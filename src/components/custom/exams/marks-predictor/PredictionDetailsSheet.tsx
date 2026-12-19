"use client";

import type { ReactNode } from "react";
import { Gauge, Users, Zap } from "lucide-react";
import BottomSheet from "../../shared/BottomSheet";
import { effectiveClassStats, type ClassStats } from "@/lib/gradeBoundaries";
import { gradeRange, gradeMargin } from "@/lib/gradeInsights";
import { toneForGrade } from "@/lib/gradeHistory";
import { estimateComponentGrades, type CoursePredictionResult } from "@/lib/marksPredictor";
import { TONE_TEXT } from "@/lib/uiTokens";
import { ListShell, SectionHeader, ToneBadge, ToneLegend } from "../../shared/primitives";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";

/**
 * Everything behind the two headline numbers, opened by tapping them.
 *
 * The page's first screen stays the letter and the FAT answer; this sheet is
 * where the readings, the progress split, each component's own pace, and the
 * class statistics live. All values are the same `CoursePredictionResult` the
 * page renders - nothing is recomputed with a second formula.
 */
export default function PredictionDetailsSheet({
  course,
  prediction,
  classStats,
  sourceDetail,
  onClose,
}: {
  course: EnrolledCourseItem;
  prediction: CoursePredictionResult;
  /** The statistics the summary cards pass in (manual curve or synced). */
  classStats: ClassStats | null;
  /** Both servers' pills for this subject, from the host page. */
  sourceDetail?: ReactNode;
  onClose: () => void;
}) {
  const {
    currentScoredScaled,
    potentialPendingScaled,
    pointsLostScaled,
    maxPossibleScaled,
    pacePct,
    currentStandingPct,
    theoryStats,
    labStats,
    optimalGrade,
    maximisableGrade,
    passIssues,
  } = prediction;

  const scoredPercent = Math.min(100, Math.max(0, currentScoredScaled));
  const pendingPercent = Math.min(100 - scoredPercent, Math.max(0, potentialPendingScaled));
  const lostPercent = Math.min(100 - (scoredPercent + pendingPercent), Math.max(0, pointsLostScaled));

  const margin = optimalGrade && passIssues.length === 0 ? gradeMargin(pacePct, prediction.boundaries) : null;
  const range = optimalGrade && passIssues.length === 0 ? gradeRange(pacePct, classStats, prediction.isCurved) : null;

  const rows: Array<{ label: string; value: string }> = [
    { label: "Pace", value: `${pacePct.toFixed(1)}%` },
    { label: "Pending", value: `${potentialPendingScaled.toFixed(1)} pts` },
    { label: "Secured", value: `${currentScoredScaled.toFixed(1)} pts` },
    { label: "Points lost", value: `-${pointsLostScaled.toFixed(1)} pts` },
    { label: "Maximisable", value: `${maxPossibleScaled.toFixed(1)} / 100` },
    { label: "Standing", value: `${currentStandingPct.toFixed(1)}%` },
  ];
  if (margin && (margin.next || margin.previous)) {
    rows.push({
      label: "Next grade",
      value: margin.next
        ? `+${(margin.toNext ?? 0).toFixed(1)} for ${margin.next}`
        : `top band (${margin.cushion !== null ? `${margin.cushion.toFixed(1)} cushion` : "S"})`,
    });
  }
  if (range && range.best !== range.worst) {
    rows.push({ label: "Curve range", value: `${range.worst}–${range.best} (likely ${range.likely})` });
  }

  const halves = [
    { key: "theory", label: "Theory", tone: "blue" as const, dot: "bg-indigo-500", stats: theoryStats },
    { key: "lab", label: "Lab", tone: "emerald" as const, dot: "bg-emerald-500", stats: labStats },
  ].filter((half) => half.stats);

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="predictor-grade-breakdown"
      placement="bottom-center"
      maxWidth="max-w-md"
      title="Grade breakdown"
      subtitle={`${course.courseCode} · ${course.courseType}`}
      icon={<Gauge className="w-4 h-4" />}
      accent="bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
    >
      <div className="space-y-4 px-1 pt-1">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-outfit">
              Predicted grade
            </p>
            <p
              className={`text-[32px] font-black font-outfit tracking-tight leading-none ${TONE_TEXT[toneForGrade(optimalGrade?.letter ?? "")]}`}
            >
              {optimalGrade?.letter ?? "—"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <ToneBadge tone={prediction.isCurved ? "amber" : "zinc"}>
              {prediction.isCurved ? "Curved" : "Fixed bands"}
            </ToneBadge>
            <ToneBadge tone="cyan">{maximisableGrade.letter} max</ToneBadge>
          </div>
        </div>

        <ListShell>
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="text-xs font-bold text-text-secondary dark:text-text-muted">{row.label}</span>
              <span className="text-sm font-black font-outfit text-text-heading dark:text-white tabular-nums">
                {row.value}
              </span>
            </div>
          ))}
        </ListShell>

        <div className="space-y-2">
          <ToneLegend
            items={[
              { tone: "indigo", label: `Locked ${scoredPercent.toFixed(1)}%` },
              { tone: "sky", label: `Pending ${pendingPercent.toFixed(1)}%` },
              { tone: "red", label: `Lost ${lostPercent.toFixed(1)}%` },
            ]}
          />
          <div className="h-3 w-full rounded-xl bg-surface-tertiary dark:bg-surface-secondary overflow-hidden flex">
            <div style={{ width: `${scoredPercent}%` }} className="h-full bg-indigo-600 dark:bg-indigo-500" />
            <div style={{ width: `${pendingPercent}%` }} className="h-full bg-sky-400 dark:bg-sky-500" />
            <div style={{ width: `${lostPercent}%` }} className="h-full bg-red-500 dark:bg-red-600" />
          </div>
        </div>

        {halves.length > 0 ? (
          <div className="space-y-2">
            <SectionHeader icon={Zap} title="Components" count={halves.length} />
            <ListShell>
              {halves.map((half) => {
                const pace = estimateComponentGrades(half.stats!, prediction.boundaries);
                return (
                  <div key={half.key} className="flex items-center gap-3 px-4 py-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${half.dot}`} />
                    <span className="min-w-0 flex-1 text-xs font-bold text-text-heading dark:text-zinc-200">
                      {half.label}
                    </span>
                    <span className="text-xs font-medium text-text-secondary dark:text-text-muted tabular-nums">
                      {half.stats!.scoredWeight.toFixed(1)} / {half.stats!.totalWeightConfigured} wt
                    </span>
                    <ToneBadge tone={pace?.optimal?.tone ?? half.tone} size="sm">
                      {pace?.optimal?.letter ?? "—"}
                    </ToneBadge>
                  </div>
                );
              })}
            </ListShell>
          </div>
        ) : null}

        <div className="space-y-2">
          <SectionHeader icon={Users} title="Class statistics" />
          {sourceDetail ? <div className="flex flex-wrap items-center gap-2 px-1">{sourceDetail}</div> : null}
          <p className="px-1 text-xs font-medium leading-relaxed text-text-secondary dark:text-text-muted">
            {classStats
              ? `${classStats.count} ${classStats.count === 1 ? "peer" : "peers"} · μ ${classStats.mean.toFixed(1)} · σ ${(effectiveClassStats(classStats)?.sd ?? classStats.sd).toFixed(1)}${classStats.manual ? " · your curve" : ""}`
              : "No class data yet — the fixed bands are shown."}
          </p>
        </div>
      </div>
    </BottomSheet>
  );
}
