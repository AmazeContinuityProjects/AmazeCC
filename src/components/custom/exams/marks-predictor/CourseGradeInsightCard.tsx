"use client";

import { useMemo } from "react";
import { computeCoursePrediction } from "@/lib/marksPredictor";
import { classPositionLabel } from "@/lib/classPosition";
import { effectiveClassStats, hasUsableClassStats } from "@/lib/gradeBoundaries";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import SubjectMeterCard from "./SubjectMeterCard";
import { buildCourseConfig, type EnrolledCourseItem } from "./useCoursePredictionScope";
import { useCourseStatsSources } from "./useCourseStatsSources";

export default function CourseGradeInsightCard({
  course,
  baseStats,
  semesterId = PREDICTOR_PUBLIC_SEMESTER.vtopId,
}: {
  course: EnrolledCourseItem;
  baseStats: Record<string, any>;
  semesterId?: string;
}) {
  const courses = useMemo(() => [course], [course]);
  const sources = useCourseStatsSources(courses, baseStats, semesterId);
  const config = useMemo(() => buildCourseConfig(course, null), [course]);

  const classStats = useMemo(() => {
    const detail = sources.sourceDetailFor(course);
    if (!detail) return null;
    const source = sources.sourceForCourse(course);
    return source === "unicc" ? detail.unicc : detail.amazecc;
  }, [sources, course]);

  const prediction = useMemo(
    () =>
      computeCoursePrediction({
        courseCode: course.courseCode,
        courseTitle: course.courseTitle,
        courseType: course.courseType,
        theoryAssessments: config.theory,
        labAssessments: config.lab,
        theoryCredits: config.theoryCredits,
        labCredits: config.labCredits,
        courseSystem: course.courseSystem,
        classStats,
      }),
    [course, config, classStats],
  );

  const source = sources.sourceForCourse(course);
  const sourceLabel = sources.isSourceAuto(course)
    ? `Auto (${source === "unicc" ? "UniCC" : "AmazeCC"})`
    : source === "unicc"
      ? "UniCC"
      : "AmazeCC";

  const cycle = () => {
    const current = sources.isSourceAuto(course) ? "auto" : sources.sourceForCourse(course);
    const next = current === "auto" ? "unicc" : current === "unicc" ? "amazecc" : "auto";
    sources.handleSourceChange(course, next as "auto" | "amazecc" | "unicc");
  };

  // Where this mark sits in the class (backlog #36), kept from the old
  // grade-insights section when upstream moved to the meter card.
  const position = useMemo(() => {
    if (!hasUsableClassStats(classStats as any)) return null;
    const used = effectiveClassStats(classStats as any);
    const mean = Number((classStats as any)?.mean);
    const sd = Number(used?.sd ?? (classStats as any)?.sd);
    const pct = prediction.currentStandingPct;
    if (!Number.isFinite(pct) || pct <= 0) return null;
    return classPositionLabel(pct, mean, sd);
  }, [classStats, prediction.currentStandingPct]);

  return (
    <div className="space-y-2">
      <SubjectMeterCard
        prediction={prediction}
        classStats={classStats}
        courseType={course.courseType}
        sourceCycle={{ label: sourceLabel, onCycle: cycle }}
      />
      {position ? (
        <p className="px-1 font-mono text-xs font-semibold text-text-primary">
          You: {position.charAt(0).toLowerCase() + position.slice(1)}
          <span className="font-normal text-text-muted"> (estimate from the class average)</span>
        </p>
      ) : null}
    </div>
  );
}
