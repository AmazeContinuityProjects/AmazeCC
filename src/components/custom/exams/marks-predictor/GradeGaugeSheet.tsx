"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Gauge, ShieldCheck, Users } from "lucide-react";
import BottomSheet from "../../shared/BottomSheet";
import { gradeAt, isRelativeGrading, type ClassStats, type GradedBoundary } from "@/lib/gradeBoundaries";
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
 * Tapping a band names its range; the full page is one button away, and it is
 * where editing happens.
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
/** Band thickness; the letters ride inside it, so it has to hold 8.5px text. */
const BAND = 18;
/** Left-to-right semicircle; `pathLength={100}` makes dash units percentages. */
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

/**
 * Band colour and the letter colour that reads on it: light bands (amber,
 * cyan, soft red) take near-black ink, saturated dark ones take white.
 */
const GRADE_STYLE: Record<string, { band: string; letter: string }> = {
  S: { band: "stroke-amber-500", letter: "fill-zinc-900" },
  A: { band: "stroke-emerald-500", letter: "fill-white" },
  B: { band: "stroke-blue-500", letter: "fill-white" },
  C: { band: "stroke-cyan-500", letter: "fill-zinc-900" },
  D: { band: "stroke-violet-500", letter: "fill-white" },
  E: { band: "stroke-red-500", letter: "fill-white" },
  F: { band: "stroke-red-400", letter: "fill-zinc-900" },
};

/** One contiguous grade band on the 0-100 scale. */
interface Segment {
  grade: string;
  from: number;
  to: number;
}

/** The ladder as bands, top grade first; zero-width bands are dropped. */
function ladderSegments(boundaries: readonly GradedBoundary[]): Segment[] {
  const out: Segment[] = [];
  boundaries.forEach((band, index) => {
    const to = index === 0 ? 100 : boundaries[index - 1].limit;
    if (to > band.limit) out.push({ grade: band.grade, from: band.limit, to });
  });
  return out;
}

/** Point on the arc for a 0-100 percentage (0 = left, 50 = top, 100 = right). */
function polar(pct: number, radius: number): { x: number; y: number } {
  const angle = Math.PI * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return { x: CX + radius * Math.cos(angle), y: CY - radius * Math.sin(angle) };
}

function MeterGauge({
  prediction,
  classStats,
  segments,
  selectedGrade,
  onSelectGrade,
}: {
  prediction: CoursePredictionResult;
  classStats: ClassStats | null;
  segments: Segment[];
  selectedGrade: string | null;
  onSelectGrade: (grade: string | null) => void;
}) {
  // No mark entered yet → no needle and no letter: a pace cannot be read from
  // a course with nothing released (the engine's own rule, `optimalGrade`).
  const hasMark = prediction.optimalGrade !== null;
  const mark = Math.max(0, Math.min(100, prediction.currentStandingPct));
  const grade = hasMark ? gradeAt(mark, prediction.boundaries) : null;
  const mean = classStats && classStats.count > 0 ? classStats.mean : null;

  const needleTip = polar(mark, R - BAND / 2 - 6);
  const needleTail = polar(mark, HUB_R + 2);
  const meanInner = mean === null ? null : polar(mean, R - BAND / 2 - 2);
  const meanOuter = mean === null ? null : polar(mean, R + BAND / 2 + 2);

  return (
    <svg
      viewBox="0 -4 200 144"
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
        strokeWidth={BAND}
        className="stroke-surface-tertiary dark:stroke-zinc-800"
      />

      {segments.map((segment) => {
        const width = segment.to - segment.from;
        const style = GRADE_STYLE[segment.grade] ?? { band: "stroke-zinc-400", letter: "fill-white" };
        const active = selectedGrade === segment.grade;
        const dimmed = selectedGrade !== null && !active;
        const mid = polar((segment.from + segment.to) / 2, R);
        return (
          <g
            key={segment.grade}
            role="button"
            aria-label={`${segment.grade} grade, ${segment.from} to ${segment.to}`}
            opacity={dimmed ? 0.45 : 1}
            className="cursor-pointer"
            onClick={(event) => {
              event.stopPropagation();
              onSelectGrade(active ? null : segment.grade);
            }}
          >
            <path
              d={ARC}
              pathLength={100}
              fill="none"
              strokeWidth={active ? BAND + 4 : BAND}
              strokeDasharray={`${width} 100`}
              strokeDashoffset={-segment.from}
              className={style.band}
            />
            {width >= 5 ? (
              <text
                x={mid.x}
                y={mid.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.5}
                fontWeight={900}
                className={style.letter}
              >
                {segment.grade}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* Demarcation numbers outside the arc: where each band starts. */}
      {segments.map((segment, index) =>
        index === segments.length - 1 ? null : (
          <text
            key={`edge-${segment.grade}`}
            x={polar(segment.from, R + BAND / 2 + 6).x}
            y={polar(segment.from, R + BAND / 2 + 6).y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={6.5}
            fontWeight={700}
            className="fill-text-muted dark:fill-zinc-400"
          >
            {segment.from}
          </text>
        ),
      )}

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

  const segments = useMemo(() => ladderSegments(prediction.boundaries), [prediction.boundaries]);
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const selected = segments.find((segment) => segment.grade === selectedGrade) ?? null;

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
      {/* A tap anywhere in the sheet clears a band highlight; the bands
          themselves stop propagation. */}
      <div className="space-y-4 px-1 pt-1" onClick={() => setSelectedGrade(null)}>
        <MeterGauge
          prediction={prediction}
          classStats={classContext}
          segments={segments}
          selectedGrade={selectedGrade}
          onSelectGrade={setSelectedGrade}
        />

        <div className="min-h-6 flex items-center justify-center text-center">
          {selected ? (
            <p className="text-xs font-bold text-text-secondary dark:text-text-muted">
              <span className={TONE_TEXT[toneForGrade(selected.grade)]}>{selected.grade} grade</span>
              <span>
                {" "}
                · {selected.from}–{selected.to} marks · {selected.to - selected.from}% of the scale
              </span>
            </p>
          ) : (
            <p className="text-xs font-medium text-text-muted dark:text-zinc-500">Tap a band for its grade range</p>
          )}
        </div>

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
