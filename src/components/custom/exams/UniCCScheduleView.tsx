"use client";

import { RefreshCcw } from "lucide-react";

/**
 * UniCC Exam Schedule view, mirroring
 * `/home/sugeethjsa/GitHub/arya4930/UniCC/src/components/custom/Exams/SchduleDisplay.tsx`.
 */
export default function UniCCScheduleView({
  data,
  handleScheduleFetch,
}: {
  data: any;
  handleScheduleFetch: () => Promise<unknown>;
}) {
  const schedule: Record<string, any[]> = data?.Schedule || data?.schedule || {};
  const groups = Object.entries(schedule).filter(([, list]) => Array.isArray(list) && list.length > 0);

  return (
    <div className="space-y-5 p-1">
      <div className="flex items-center justify-center gap-3">
        <h1 className="text-center text-xl font-bold text-text-heading">Exam Schedule</h1>
        <button
          type="button"
          onClick={() => void handleScheduleFetch()}
          aria-label="Refresh exam schedule"
          className="inline-flex items-center justify-center rounded-lg bg-primary p-2 text-primary-foreground transition-colors hover:opacity-90"
        >
          <RefreshCcw className="h-4 w-4" />
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
          No exam schedule published yet.
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([examType, subjects]) => (
            <section key={examType} className="unicc-stat-card overflow-hidden p-4">
              <h2 className="mb-3 text-base font-semibold text-text-heading">{examType}</h2>
              <div className="overflow-x-auto rounded-lg border border-border-muted">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-secondary text-text-secondary">
                    <tr>
                      <th className="px-3 py-2 font-medium">Course</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Time</th>
                      <th className="px-3 py-2 font-medium">Session</th>
                      <th className="px-3 py-2 font-medium">Venue</th>
                      <th className="px-3 py-2 font-medium">Seat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-muted">
                    {subjects.map((subj: any, i: number) => (
                      <tr key={`${subj.courseCode ?? i}-${i}`} className="text-text-primary">
                        <td className="px-3 py-2">
                          <div className="font-medium text-text-heading">{subj.courseTitle || subj.courseCode}</div>
                          {subj.courseCode && <div className="text-xs text-text-muted">{subj.courseCode}</div>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{subj.examDate || "-"}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {subj.examTime || subj.reportingTime || "-"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">{subj.examSession || "-"}</td>
                        <td className="px-3 py-2">{subj.venue && subj.venue !== "-" ? subj.venue : "TBA"}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {subj.seatNo && subj.seatNo !== "-" ? subj.seatNo : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
