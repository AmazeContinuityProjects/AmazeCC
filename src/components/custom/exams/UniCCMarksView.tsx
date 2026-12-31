"use client";

import { useState } from "react";
import { X } from "lucide-react";

function formatNumber(num: unknown): string {
  const n = Number(num);
  if (num == null || !Number.isFinite(n)) return "-";
  return Number(n.toFixed(2)).toString();
}

function getNumeric(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function ScoreRing({ weighted, weightPercent }: { weighted: number; weightPercent: number }) {
  const pct = weightPercent > 0 ? Math.max(0, Math.min(100, (weighted / weightPercent) * 100)) : 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative ml-4 h-20 w-20 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#CBD5E1" strokeWidth="8" className="opacity-35" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#22C55E"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums text-text-heading">
        {formatNumber(weighted)}/{formatNumber(weightPercent)}
      </span>
    </div>
  );
}

/**
 * UniCC Academic Marks view, mirroring
 * `/home/sugeethjsa/GitHub/arya4930/UniCC/src/components/custom/Exams/marksDislay.tsx`.
 */
export default function UniCCMarksView({ marksData }: { marksData: any }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const courses: any[] = Array.isArray(marksData?.courses) ? marksData.courses : [];

  if (courses.length === 0) {
    return (
      <div className="space-y-4 p-2">
        <h1 className="text-center text-xl font-bold text-text-heading">Academic Marks</h1>
        <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
          No marks data available yet.
        </div>
      </div>
    );
  }

  const openCourse = courses.find((c, i) => `${c.slNo ?? c.courseCode}-${i}` === openKey);

  return (
    <div className="space-y-4 p-1">
      <h1 className="text-center text-xl font-bold text-text-heading">Academic Marks</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course, idx) => {
          const key = `${course.slNo ?? course.courseCode}-${idx}`;
          const assessments: any[] = Array.isArray(course.assessments) ? course.assessments : [];
          const totals = assessments.reduce(
            (acc, asm) => ({
              max: acc.max + getNumeric(asm.maxMark),
              scored: acc.scored + getNumeric(asm.scoredMark),
              weightPercent: acc.weightPercent + getNumeric(asm.weightagePercent),
              weighted: acc.weighted + getNumeric(asm.weightageMark),
            }),
            { max: 0, scored: 0, weightPercent: 0, weighted: 0 },
          );

          return (
            <button
              key={key}
              type="button"
              onClick={() => setOpenKey(key)}
              className="unicc-stat-card flex w-full cursor-pointer items-center justify-between p-4 text-left"
            >
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <span className="break-words text-sm font-medium text-text-heading sm:text-base">
                  {course.courseCode} - {course.courseTitle}
                </span>
                {course.courseType && (
                  <span className="rounded-full border border-border-strong bg-surface-secondary px-3 py-0.5 text-xs text-text-secondary">
                    {course.courseType}
                  </span>
                )}
              </div>
              <ScoreRing weighted={totals.weighted} weightPercent={totals.weightPercent} />
            </button>
          );
        })}
      </div>

      {openCourse && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Course marks details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setOpenKey(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border-muted bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpenKey(null)}
              aria-label="Close marks modal"
              className="absolute right-3 top-3 rounded-lg p-2 text-text-secondary hover:bg-surface-hover"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="pr-10 text-lg font-semibold text-text-heading">
              {openCourse.courseCode} – {openCourse.courseTitle}
            </h2>
            {openCourse.courseType && <p className="mb-4 mt-1 text-sm text-text-muted">{openCourse.courseType}</p>}

            <div className="overflow-x-auto rounded-lg border border-border-muted">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-secondary text-text-secondary">
                  <tr>
                    <th className="px-3 py-2 font-medium">Assessment</th>
                    <th className="px-3 py-2 text-right font-medium">Scored</th>
                    <th className="px-3 py-2 text-right font-medium">Max</th>
                    <th className="px-3 py-2 text-right font-medium">Weight %</th>
                    <th className="px-3 py-2 text-right font-medium">Weighted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-muted">
                  {(openCourse.assessments || []).map((asm: any, i: number) => (
                    <tr key={`${asm.title ?? asm.markTitle ?? i}-${i}`} className="text-text-primary">
                      <td className="px-3 py-2">{asm.title || asm.markTitle || `Item ${i + 1}`}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(asm.scoredMark)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(asm.maxMark)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(asm.weightagePercent)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatNumber(asm.weightageMark)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
