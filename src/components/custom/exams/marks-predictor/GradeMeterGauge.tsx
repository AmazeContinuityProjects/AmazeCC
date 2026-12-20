"use client";

import { gradeAt, type ClassStats, type GradedBoundary } from "@/lib/gradeBoundaries";
import { GRADE_HEX } from "@/lib/gradeColors";
import { toneForGrade } from "@/lib/gradeHistory";
import type { CoursePredictionResult } from "@/lib/marksPredictor";
import { TONE_TEXT } from "@/lib/uiTokens";

/**
 * The S-F ladder as a semicircular meter, with the student's standing as a
 * needle and the class mean as a white tick.
 *
 * Shared by the subject page's meter card and the phone's gauge sheet, so the
 * two can never disagree about a band: both draw the same
 * `prediction.boundaries`, and the needle is read with the same `gradeAt` the
 * ladder uses.
 */
export const GAUGE_R = 84;
export const GAUGE_CX = 100;
export const GAUGE_CY = 100;
/** The hub is a dial, not a dot: it holds "69.6%" and "GRADE B" without touching its edge. */
export const GAUGE_HUB_R = 34;
/** Band thickness; the letters ride inside it, so it has to hold 8.5px text. */
export const GAUGE_BAND = 18;
/** Left-to-right semicircle; `pathLength={100}` makes dash units percentages. */
const ARC = `M ${GAUGE_CX - GAUGE_R} ${GAUGE_CY} A ${GAUGE_R} ${GAUGE_R} 0 0 1 ${GAUGE_CX + GAUGE_R} ${GAUGE_CY}`;

/**
 * Band colour and the letter colour that reads on it: light bands (amber,
 * cyan, soft red) take near-black ink, saturated dark ones take white.
 */
const GRADE_STYLE: Record<string, { band: string; letter: string }> = {
  S: { band: `stroke-[${GRADE_HEX.S}]`, letter: "fill-zinc-900" },
  A: { band: `stroke-[${GRADE_HEX.A}]`, letter: "fill-white" },
  B: { band: `stroke-[${GRADE_HEX.B}]`, letter: "fill-white" },
  C: { band: `stroke-[${GRADE_HEX.C}]`, letter: "fill-zinc-900" },
  D: { band: `stroke-[${GRADE_HEX.D}]`, letter: "fill-white" },
  E: { band: `stroke-[${GRADE_HEX.E}]`, letter: "fill-white" },
  F: { band: `stroke-[${GRADE_HEX.F}]`, letter: "fill-zinc-900" },
};

/** One contiguous grade band on the 0-100 scale. */
export interface GaugeSegment {
  grade: string;
  from: number;
  to: number;
}

/** The ladder as bands, top grade first; zero-width bands are dropped. */
export function ladderSegments(boundaries: readonly GradedBoundary[]): GaugeSegment[] {
  const out: GaugeSegment[] = [];
  boundaries.forEach((band, index) => {
    const to = index === 0 ? 100 : boundaries[index - 1].limit;
    if (to > band.limit) out.push({ grade: band.grade, from: band.limit, to });
  });
  return out;
}

/** The E floor is the F band's upper edge (absolute 50, or min(mean-2σ, 50) on a curve). */
function fTopFromBoundaries(boundaries: readonly GradedBoundary[]): number {
  const e = boundaries.find((b) => b.grade === "E");
  return e ? e.limit : 50;
}

/**
 * Map a real 0–100 percentage to the gauge's 0–100 display scale.
 * Compact mode gives F a fixed 10% of the arc and scales S–E across the rest,
 * so the passing bands stay readable while F (0 up to the E floor) stays small.
 */
export function gaugeDisplayPct(pct: number, boundaries: readonly GradedBoundary[], compact: boolean): number {
  const p = Math.max(0, Math.min(100, pct));
  if (!compact) return p;
  const fTop = Math.max(0, Math.min(100, fTopFromBoundaries(boundaries)));
  if (fTop <= 0 || fTop >= 100) return p;
  if (p <= fTop) return (p / fTop) * 10;
  return 10 + ((p - fTop) / (100 - fTop)) * 90;
}

/** Point on the arc for a 0-100 percentage (0 = left, 50 = top, 100 = right). */
function polar(pct: number, radius: number): { x: number; y: number } {
  const angle = Math.PI * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return { x: GAUGE_CX + radius * Math.cos(angle), y: GAUGE_CY - radius * Math.sin(angle) };
}

export default function GradeMeterGauge({
  prediction,
  classStats,
  segments,
  selectedGrade = null,
  onSelectGrade,
  compactFBand = true,
}: {
  prediction: CoursePredictionResult;
  classStats: ClassStats | null;
  segments: GaugeSegment[];
  selectedGrade?: string | null;
  /** Omit to draw a read-only meter (no band taps). */
  onSelectGrade?: (grade: string | null) => void;
  /** Compact the F band to 10% of the arc so S–E get the rest (default). */
  compactFBand?: boolean;
}) {
  // No mark entered yet → no needle and no letter: a pace cannot be read from
  // a course with nothing released (the engine's own rule, `optimalGrade`).
  const hasMark = prediction.optimalGrade !== null;
  const mark = Math.max(0, Math.min(100, prediction.currentStandingPct));
  const grade = hasMark ? gradeAt(mark, prediction.boundaries) : null;
  const mean = classStats && classStats.count > 0 ? classStats.mean : null;

  const displayMark = gaugeDisplayPct(mark, prediction.boundaries, compactFBand);
  const needleTip = polar(displayMark, GAUGE_R - GAUGE_BAND / 2 - 6);
  const needleTail = polar(displayMark, GAUGE_HUB_R + 2);
  const meanDisplay = mean === null ? null : gaugeDisplayPct(mean, prediction.boundaries, compactFBand);
  const meanInner = meanDisplay === null ? null : polar(meanDisplay, GAUGE_R - GAUGE_BAND / 2 - 2);
  const meanOuter = meanDisplay === null ? null : polar(meanDisplay, GAUGE_R + GAUGE_BAND / 2 + 2);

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
        strokeWidth={GAUGE_BAND}
        className="stroke-surface-tertiary dark:stroke-zinc-800"
      />

      {segments.map((segment) => {
        const dispFrom = gaugeDisplayPct(segment.from, prediction.boundaries, compactFBand);
        const dispTo = gaugeDisplayPct(segment.to, prediction.boundaries, compactFBand);
        const width = dispTo - dispFrom;
        const style = GRADE_STYLE[segment.grade] ?? { band: "stroke-zinc-400", letter: "fill-white" };
        const active = selectedGrade === segment.grade;
        const dimmed = selectedGrade !== null && !active;
        const mid = polar((dispFrom + dispTo) / 2, GAUGE_R);
        return (
          <g
            key={segment.grade}
            role={onSelectGrade ? "button" : undefined}
            aria-label={onSelectGrade ? `${segment.grade} grade, ${segment.from} to ${segment.to}` : undefined}
            opacity={dimmed ? 0.45 : 1}
            className={onSelectGrade ? "cursor-pointer" : undefined}
            onClick={
              onSelectGrade
                ? (event) => {
                    event.stopPropagation();
                    onSelectGrade(active ? null : segment.grade);
                  }
                : undefined
            }
          >
            <path
              d={ARC}
              pathLength={100}
              fill="none"
              strokeWidth={active ? GAUGE_BAND + 4 : GAUGE_BAND}
              strokeDasharray={`${width} 100`}
              strokeDashoffset={-dispFrom}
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
      {segments.map((segment, index) => {
        if (index === segments.length - 1) return null;
        const dispFrom = gaugeDisplayPct(segment.from, prediction.boundaries, compactFBand);
        return (
          <text
            key={`edge-${segment.grade}`}
            x={polar(dispFrom, GAUGE_R + GAUGE_BAND / 2 + 6).x}
            y={polar(dispFrom, GAUGE_R + GAUGE_BAND / 2 + 6).y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={6.5}
            fontWeight={700}
            className="fill-text-muted dark:fill-zinc-400"
          >
            {segment.from}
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
        cx={GAUGE_CX}
        cy={GAUGE_CY}
        r={GAUGE_HUB_R}
        strokeWidth={1}
        className="fill-white dark:fill-zinc-900 stroke-zinc-200 dark:stroke-zinc-700"
      />
      <text
        x={GAUGE_CX}
        y={GAUGE_CY - 4}
        textAnchor="middle"
        fontSize={16}
        fontWeight={900}
        className="fill-zinc-900 dark:fill-white font-outfit"
      >
        {hasMark ? `${mark.toFixed(1)}%` : "–"}
      </text>
      <text
        x={GAUGE_CX}
        y={GAUGE_CY + 11}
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
