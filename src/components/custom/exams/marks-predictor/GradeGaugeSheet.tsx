"use client";

import { useMemo } from "react";
import { ChevronRight, Gauge, ShieldCheck, Users } from "lucide-react";
import BottomSheet from "../../shared/BottomSheet";
import { gradeAt, isRelativeGrading, type ClassStats } from "@/lib/gradeBoundaries";
import type { CoursePredictionResult } from "@/lib/marksPredictor";
import { toneForGrade } from "@/lib/gradeHistory";
import { TONE_TEXT } from "@/lib/uiTokens";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";

/**
 * The phone's quick read of one subject: a gauge of the whole ladder, the
 * student's standing on it, and the class behind it.
 *
 * Every number is the engine's, not a second opinion: the bands are
 * `prediction.boundaries` (already curved or absolute per VIT v5.0 rules), the
 * mark is `currentStandingPct` read with `gradeAt` exactly as the ladder reads
 * it, and the mean/count are the same class statistics the predictor used.
 * The full page is one tap away, and it is where editing happens.
 */
const R = 84;
const CX = 100;
const CY = 100;
/**
 * The hub is a dial, not a dot: it has to hold "69.6%" and "GRADE B" without
 * either touching its edge, so it is sized for the longest pair (three digits
 * plus a letter grade), not for the needle's base.
 */
const HUB_R = 34;
/** Left-to-right semicircle; `pathLength={100}` makes dash units percentages. */
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

const GRADE_STROKE: Record<string, string> = {
  S: "stroke-amber-500",
  A: "stroke-emerald-500",
  B: "stroke-blue-500",
  C: "stroke-cyan-500",
  D: "stroke-violet-500",
  E: "stroke-red-500",
  F: "stroke-red-400",
};

/** Point on the arc for a 0-100 percentage (0 = left, 50 = top, 100 = right). */
function polar(pct: number, radius: number): { x: number; y: number } {
  const angle = Math.PI * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return { x: CX + radius * Math.cos(angle), y: CY - radius * Math.sin(angle) };
}

function MeterGauge({ prediction, classStats }: { prediction: CoursePredictionResult; classStats: ClassStats | null }) {
  const segments = useMemo(() => {
    const out: Array<{ grade: string; from: number; to: number }> = [];
    prediction.boundaries.forEach((band, index) => {
      const to = index === 0 ? 100 : prediction.boundaries[index - 1].limit;
      if (to > band.limit) out.push({ grade: band.grade, from: band.limit, to });
    });
    return out;
  }, [prediction.boundaries]);

  // No mark entered yet → no needle and no letter: a pace cannot be read from
  // a course with nothing released (the engine's own rule, `optimalGrade`).
  const hasMark = prediction.optimalGrade !== null;
  const mark = Math.max(0, Math.min(100, prediction.currentStandingPct));
  const grade = hasMark ? gradeAt(mark, prediction.boundaries) : null;
  const mean = classStats && classStats.count > 0 ? classStats.mean : null;

  const needleTip = polar(mark, R - 16);
  const needleTail = polar(mark, HUB_R + 2);
  const meanInner = mean === null ? null : polar(mean, R - 12);
  const meanOuter = mean === null ? null : polar(mean, R + 4);

  return (
    <svg
      viewBox="0 0 200 140"
      role="img"
      aria-label={
        hasMark
          ? `Grade meter: ${mark.toFixed(1)} percent, grade ${grade}${mean === null ? "" : `, class mean ${mean.toFixed(1)}`}`
          : "Grade meter: no marks entered yet"
      }
      className="w-full max-w-[420px] mx-auto block"
    >
      <path
        d={ARC}
        pathLength={100}
        fill="none"
        strokeWidth={13}
        className="stroke-surface-tertiary dark:stroke-zinc-800"
      />
      {segments.map((segment) => (
        <path
          key={segment.grade}
          d={ARC}
          pathLength={100}
          fill="none"
          strokeWidth={13}
          strokeDasharray={`${segment.to - segment.from} 100`}
          strokeDashoffset={-segment.from}
          className={GRADE_STROKE[segment.grade] ?? "stroke-zinc-400"}
        />
      ))}

      {/* Band letters, only where the band is wide enough to hold one. */}
      {segments
        .filter((segment) => segment.to - segment.from >= 6)
        .map((segment) => {
          const point = polar((segment.from + segment.to) / 2, R + 13);
          return (
            <text
              key={`label-${segment.grade}`}
              x={point.x}
              y={point.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={9}
              fontWeight={800}
              className="fill-text-muted dark:fill-zinc-400"
            >
              {segment.grade}
            </text>
          );
        })}

      {/* The class mean: a thick white radial tick, readable over any band. */}
      {meanInner && meanOuter ? (
        <line
          data-gauge-mean
          x1={meanInner.x}
          y1={meanInner.y}
          x2={meanOuter.x}
          y2={meanOuter.y}
          strokeWidth={4}
          strokeLinecap="round"
          className="stroke-white"
          style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.6))" }}
        />
      ) : null}

      {hasMark ? (
        <line
          data-gauge-needle
          x1={needleTail.x}
          y1={needleTail.y}
          x2={needleTip.x}
          y2={needleTip.y}
          strokeWidth={3}
          strokeLinecap="round"
          className="stroke-zinc-900 dark:stroke-white"
        />
      ) : null}

      <circle
        cx={CX}
        cy={CY}
        r={HUB_R}
        strokeWidth={1}
        className="fill-white dark:fill-zinc-900 stroke-zinc-200 dark:stroke-zinc-700"
      />
      <text
        x={CX}
        y={CY - 4}
        textAnchor="middle"
        fontSize={16}
        fontWeight={900}
        className="fill-zinc-900 dark:fill-white font-outfit"
      >
        {hasMark ? `${mark.toFixed(1)}%` : "–"}
      </text>
      <text
        x={CX}
        y={CY + 11}
        textAnchor="middle"
        fontSize={8.5}
        fontWeight={800}
        letterSpacing={0.4}
        className={hasMark && grade ? `fill-current ${TONE_TEXT[toneForGrade(grade)]}` : "fill-text-muted"}
      >
        {hasMark && grade ? `GRADE ${grade}` : "NO MARKS"}
      </text>
    </svg>
  );
}

export default function GradeGaugeSheet({
  course,
  prediction,
  classStats,
  onClose,
  onOpenDetails,
}: {
  course: EnrolledCourseItem;
  prediction: CoursePredictionResult;
  /** Pooled class statistics behind the ladder; null when nothing synced. */
  classStats: ClassStats | null;
  onClose: () => void;
  onOpenDetails: () => void;
}) {
  // Absolute-graded courses (soft skills, labs, projects, online courses) never
  // curve, so the class mean and the synced count carry no meaning there: name
  // the grading mode instead of showing numbers nobody should read.
  const isRelative = isRelativeGrading(null, course.courseType);
  const classContext = isRelative ? classStats : null;

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="predictor-grade-gauge"
      placement="bottom-center"
      maxWidth="max-w-md"
      title={course.courseTitle}
      subtitle={course.courseCode}
      icon={<Gauge className="w-4 h-4" />}
      accent="bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
    >
      <div className="space-y-4 px-1 pt-1">
        <MeterGauge prediction={prediction} classStats={classContext} />

        {isRelative ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-text-secondary dark:text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {classStats
                ? `${classStats.count} synced ${classStats.count === 1 ? "mark" : "marks"}`
                : "No class data yet"}
            </span>
            {classStats ? <span className="tabular-nums">class mean {classStats.mean.toFixed(1)}%</span> : null}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-bold text-text-secondary dark:text-text-muted">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
            Absolute grading
          </div>
        )}

        <button
          type="button"
          onClick={onOpenDetails}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-primary/90 active:scale-[0.98] text-primary-foreground font-bold px-5 py-3 text-sm shadow-xs transition-all cursor-pointer"
        >
          Open full details
          <ChevronRight className="w-4 h-4" />
        </button>

        <p className="text-xs font-medium leading-relaxed text-center text-text-muted dark:text-zinc-500 text-pretty">
          Bands follow VIT v5.0 curve rules from this page&apos;s engine. A prediction, not an official result.
        </p>
      </div>
    </BottomSheet>
  );
}
