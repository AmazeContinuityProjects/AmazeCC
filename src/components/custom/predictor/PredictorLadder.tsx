"use client";

import { useId, useState } from "react";
import { Sparkles } from "lucide-react";
import GradeLadderChart from "@/components/custom/exams/marks-predictor/GradeLadderChart";
import { gradeAt, type ClassStats, type GradedBoundary } from "@/lib/gradeBoundaries";
import { toneForGrade } from "@/lib/gradeHistory";
import { ladderBands, nextGrade } from "@/lib/predictorSemester";
import { ToneBadge } from "../shared/primitives";

/**
 * One course's S–F ladder with a what-if slider.
 *
 * This is the grader's own visual (`GradeLadderChart`) fed by the shared
 * boundary engine, so the public page cannot disagree with the in-app
 * predictor about where a band starts. The slider is the page's one
 * interactive claim: the letter moves with the mark, read by `gradeAt` exactly
 * as a real total would be read.
 */
export default function PredictorLadder({
  boundaries,
  stats,
  className = "",
  defaultMark = 70,
}: {
  boundaries: GradedBoundary[];
  /** Pooled class statistics behind the ladder, for the caption. */
  stats?: ClassStats | null;
  className?: string;
  defaultMark?: number;
}) {
  const sliderId = useId();
  const [mark, setMark] = useState(defaultMark);
  const bands = ladderBands(boundaries);
  const grade = gradeAt(mark, boundaries);
  const next = nextGrade(mark, boundaries);

  return (
    <div className={`space-y-3 ${className}`.trim()}>
      <GradeLadderChart bands={bands} standingGrade={grade} currentPct={mark} />

      <div className="rounded-2xl border border-border-muted dark:border-border bg-surface p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={sliderId}
            className="text-xs font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-outfit"
          >
            What if you score
          </label>
          <ToneBadge tone={toneForGrade(grade)}>
            {mark}% · {grade}
          </ToneBadge>
        </div>

        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={mark}
          onChange={(event) => setMark(Number(event.target.value))}
          aria-label="Simulated marks percentage"
          className="w-full accent-indigo-500 cursor-pointer"
        />

        <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary dark:text-text-muted">
          <Sparkles className="w-3.5 h-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
          {next ? (
            <span>
              <strong className="text-text-heading dark:text-white font-black">{next.climb.toFixed(0)}</strong> more
              points to reach {next.grade}
            </span>
          ) : (
            <span>Top band of this ladder</span>
          )}
          {stats && stats.count > 0 ? (
            <span className="text-text-muted dark:text-zinc-500">
              · curve from {stats.count} synced {stats.count === 1 ? "mark" : "marks"}
            </span>
          ) : null}
        </p>
      </div>
    </div>
  );
}
