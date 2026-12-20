"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Gauge, ShieldCheck, Users } from "lucide-react";
import { useAtomValue } from "jotai";
import BottomSheet from "../../shared/BottomSheet";
import { isRelativeGrading, type ClassStats } from "@/lib/gradeBoundaries";
import type { CoursePredictionResult } from "@/lib/marksPredictor";
import { toneForGrade } from "@/lib/gradeHistory";
import { TONE_TEXT } from "@/lib/uiTokens";
import { settingsAtom } from "@/store/settingsAtoms";
import GradeMeterGauge, { ladderSegments } from "./GradeMeterGauge";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";

/**
 * The phone's quick read of one subject: the meter of the whole ladder, the
 * student's standing on it, and the class behind it.
 *
 * Every number is the engine's, not a second opinion: the bands are
 * `prediction.boundaries` (already curved or absolute per VIT v5.0 rules), the
 * mark is `currentStandingPct` read with `gradeAt` exactly as the ladder reads
 * it, and the mean/count are the same class statistics the predictor used.
 * Tapping a band names its range; the full page is one button away, and it is
 * where editing happens.
 */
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
  const settings = useAtomValue(settingsAtom);
  const compactFBand = settings.predictorCompactFBand ?? true;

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
        <GradeMeterGauge
          prediction={prediction}
          classStats={classContext}
          segments={segments}
          selectedGrade={selectedGrade}
          onSelectGrade={setSelectedGrade}
          compactFBand={compactFBand}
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
