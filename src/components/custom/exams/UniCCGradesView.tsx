"use client";

import { useState } from "react";
import { RefreshCcw } from "lucide-react";

function formatSemLabel(sem: string): string {
  if (sem.length >= 8) {
    const label = sem.endsWith("1") ? "FALLSEM" : sem.endsWith("5") ? "WINTERSEM" : "SEM";
    return `${label} ${sem.slice(4, -4)}-${sem.slice(6, -2)}`;
  }
  return sem;
}

/**
 * UniCC Academic Grades view, mirroring
 * `/home/sugeethjsa/GitHub/arya4930/UniCC/src/components/custom/Exams/AllGradesDisplay.tsx`.
 */
export default function UniCCGradesView({
  data,
  handleFetchGrades,
  onOpenPredictor,
}: {
  data: any;
  handleFetchGrades: () => Promise<unknown>;
  onOpenPredictor?: () => void;
}) {
  const gradesMap: Record<string, any> = data?.grades || {};
  const semesterKeys = Object.keys(gradesMap).filter((k) => gradesMap[k]);
  const [selectedSem, setSelectedSem] = useState<string>(() => semesterKeys[semesterKeys.length - 1] ?? "");

  const activeSem = semesterKeys.includes(selectedSem) ? selectedSem : (semesterKeys[semesterKeys.length - 1] ?? "");
  const semesterData = activeSem ? gradesMap[activeSem] : null;
  const gpa = semesterData?.gpa ?? null;
  const gradeList: any[] = Array.isArray(semesterData?.grades) ? semesterData.grades : [];

  return (
    <div className="space-y-4 p-1">
      <div className="flex items-center justify-center gap-3">
        <h1 className="text-center text-xl font-bold text-text-heading">Academic Grades</h1>
        <button
          type="button"
          onClick={() => void handleFetchGrades()}
          aria-label="Refresh grades"
          className="inline-flex items-center justify-center rounded-lg bg-primary p-2 text-primary-foreground transition-colors hover:opacity-90"
        >
          <RefreshCcw className="h-4 w-4" />
        </button>
      </div>

      {semesterKeys.length === 0 ? (
        <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
          No semester grades available yet.
        </div>
      ) : (
        <>
          <div className="flex w-full overflow-x-auto rounded-lg border border-border-muted">
            {semesterKeys.map((sem) => {
              const active = activeSem === sem;
              return (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSelectedSem(sem)}
                  className={`min-w-[140px] flex-1 whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                  }`}
                >
                  {formatSemLabel(sem)}
                </button>
              );
            })}
            {onOpenPredictor && (
              <button
                type="button"
                onClick={onOpenPredictor}
                className="min-w-[140px] flex-1 whitespace-nowrap bg-surface-secondary px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-hover"
              >
                Predict CGPA
              </button>
            )}
          </div>

          {gpa && (
            <div className="text-center">
              <span className="text-lg font-semibold text-green-600 dark:text-green-400">GPA: {gpa}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gradeList.map((course: any, idx: number) => (
              <div
                key={course.courseId || course.courseCode || idx}
                className="unicc-stat-card flex items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium text-text-heading sm:text-base">
                    {course.courseCode} - {course.courseTitle}
                  </span>
                  {course.courseType && (
                    <span className="mt-2 inline-flex items-center rounded-full border border-border-strong bg-surface-secondary px-3 py-0.5 text-xs text-text-secondary">
                      {course.courseType}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2 text-right text-sm">
                  <span className="whitespace-nowrap rounded-full bg-blue-100 px-3 py-1 font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                    Grade: {course.grade ?? "-"}
                  </span>
                  {course.grandTotal !== undefined && course.grandTotal !== null && (
                    <span className="whitespace-nowrap rounded-full bg-green-100 px-3 py-1 font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                      Total: {course.grandTotal}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
