"use client";

import { useMemo } from "react";
import { computeCoursePrediction } from "@/lib/marksPredictor";
import { PREDICTOR_PUBLIC_SEMESTER } from "@/lib/predictorSemester";
import SubjectMeterCard from "./SubjectMeterCard";
import { buildCourseConfig, type EnrolledCourseItem } from "./useCoursePredictionScope";
import { useCourseStatsSources, type BaseStats } from "./useCourseStatsSources";

export default function CourseGradeInsightCard({
  course,
  baseStats,
  semesterId = PREDICTOR_PUBLIC_SEMESTER.vtopId,
}: {
  course: EnrolledCourseItem;
  baseStats: BaseStats;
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

  return (
    <SubjectMeterCard
      prediction={prediction}
      classStats={classStats}
      courseType={course.courseType}
      sourceCycle={{ label: sourceLabel, onCycle: cycle }}
    />
  );
}
