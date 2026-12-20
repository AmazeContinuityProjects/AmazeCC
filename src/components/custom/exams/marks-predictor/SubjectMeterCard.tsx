"use client";

import { useState } from "react";
import { Gauge, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { useAtomValue } from "jotai";
import { effectiveClassStats, isRelativeGrading, type ClassStats } from "@/lib/gradeBoundaries";
import type { CoursePredictionResult } from "@/lib/marksPredictor";
import { toneForGrade } from "@/lib/gradeHistory";
import { TONE_TEXT } from "@/lib/uiTokens";
import { settingsAtom } from "@/store/settingsAtoms";
import GradeMeterGauge, { ladderSegments } from "./GradeMeterGauge";

/**
 * The subject page's meter: the shared gauge in a card, with a one-tap source
 * cycler (Auto → UniCC → AmazeCC). The bands are tap-selectable here too, and
 * the selected range is named under the meter.
 */
export default function SubjectMeterCard({
  prediction,
  classStats,
  courseType,
  sourceCycle,
}: {
  prediction: CoursePredictionResult;
  classStats: ClassStats | null;
  /** The subject's VTOP type, for the curve-vs-absolute caption. */
  courseType: string;
  /** The current source's label and the cycle action, from the host page. */
  sourceCycle?: { label: string; onCycle: () => void };
}) {
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const settings = useAtomValue(settingsAtom);
  const compactFBand = settings.predictorCompactFBand ?? true;
  const segments = ladderSegments(prediction.boundaries);
  const selected = segments.find((segment) => segment.grade === selectedGrade) ?? null;
  const isRelative = isRelativeGrading(null, courseType);

  return (
    <div
      className="rounded-2xl border border-border-muted dark:border-border card-surface p-4 py-5 space-y-3.5"
      onClick={() => setSelectedGrade(null)}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-outfit">
          <Gauge className="w-3.5 h-3.5" />
          Class meter
        </span>
        {sourceCycle ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              sourceCycle.onCycle();
            }}
            title="Cycle statistics source: Auto → UniCC → AmazeCC"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-9 rounded-xl border border-border-strong bg-surface text-xs font-black text-text-secondary dark:text-text-muted hover:text-text-heading dark:hover:text-white cursor-pointer active:scale-[0.97] transition-all"
          >
            <RefreshCw className="w-3 h-3" />
            {sourceCycle.label}
          </button>
        ) : null}
      </div>

      <GradeMeterGauge
        prediction={prediction}
        classStats={classStats}
        segments={segments}
        selectedGrade={selectedGrade}
        onSelectGrade={(grade) => setSelectedGrade((current) => (current === grade ? null : grade))}
        compactFBand={compactFBand}
      />

      {/* The class behind the curve: mean, pooled σ and how many students
          synced. An absolute-graded subject has no curve to describe. */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-bold text-text-secondary dark:text-text-muted">
        {isRelative ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {classStats
                ? `${classStats.count} ${classStats.count === 1 ? "student" : "students"}`
                : "No class data yet"}
            </span>
            {classStats ? (
              <span className="tabular-nums">
                μ {classStats.mean.toFixed(1)} · σ {(effectiveClassStats(classStats)?.sd ?? classStats.sd).toFixed(1)}
              </span>
            ) : null}
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
            Absolute grading
          </span>
        )}
      </div>

      <p className="min-h-5 text-center text-xs font-bold text-text-secondary dark:text-text-muted">
        {selected ? (
          <>
            <span className={TONE_TEXT[toneForGrade(selected.grade)]}>{selected.grade} grade</span> · {selected.from}–
            {selected.to} marks
          </>
        ) : (
          <span className="font-medium text-text-muted dark:text-zinc-500">Tap a band for its grade range</span>
        )}
      </p>
    </div>
  );
}
