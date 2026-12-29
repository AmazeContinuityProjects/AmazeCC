"use client";

import { CheckCircle2 } from "lucide-react";
import { KeyValue, ListRowText, ListShell, SectionHeader, StatTile } from "../../shared/primitives";
import { toneForGrade } from "@/lib/gradeHistory";
import type { ReleasedGrade } from "@/lib/onlineCourseGrades";
import type { EnrolledCourseItem } from "./useCoursePredictionScope";

/** An online course whose grade is out: the official result, with nothing left to simulate. */
export default function ReleasedGradePanel({
  course,
  released,
}: {
  course: EnrolledCourseItem;
  released: ReleasedGrade;
}) {
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatTile label="Official grade" value={released.letter} tone={toneForGrade(released.letter)} sub="From VTOP" />
        <StatTile
          label="Grand total"
          value={released.total ?? "—"}
          tone="neutral"
          sub={released.total === null ? "Not published" : "out of 100"}
        />
      </div>

      <p className="flex items-start gap-2 px-1 text-sm text-pretty leading-relaxed text-text-secondary font-medium">
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success-foreground" aria-hidden="true" />
        <span>VTOP has released this grade, so there is nothing left to predict.</span>
      </p>

      <KeyValue label="Credits" value={course.credits > 0 ? course.credits : "Not published"} />

      {released.details.length > 0 ? (
        <div className="space-y-3">
          <SectionHeader icon={CheckCircle2} title="Published marks" count={released.details.length} />
          <ListShell>
            {released.details.map((item, idx) => (
              <div key={`${item.slNo}-${idx}`} className="flex items-center gap-3 py-3 px-4 min-w-0">
                <ListRowText title={item.component} subtitle={`${item.weightagePercent}% weightage`} />
                <span className="shrink-0 text-sm font-black font-outfit text-text-heading">
                  {item.scoredMark || "—"} / {item.maxMark}
                </span>
              </div>
            ))}
          </ListShell>
        </div>
      ) : null}
    </div>
  );
}
