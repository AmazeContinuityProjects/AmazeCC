"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { GraduationCap, Sparkles } from "lucide-react";
import { storage } from "@/lib/storage";
import { PREDICTOR_PUBLIC_SEMESTER, PREDICTOR_SEMESTERS, type PredictorSemester } from "@/lib/predictorSemester";
import { SegmentedControl, ToneBadge } from "../shared/primitives";

const MarksPredictorTab = dynamic(() => import("@/components/custom/exams/MarksPredictorTab"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading your predictor…</span>
    </div>
  ),
});

const SemesterCatalogTab = dynamic(() => import("./SemesterCatalogTab"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <span className="animate-pulse text-sm text-slate-500 dark:text-gray-400">Loading the semester catalog…</span>
    </div>
  ),
});

type StudioView = "mine" | "semester";

/**
 * The signed-in predictor page.
 *
 * "My courses" is the app's own `MarksPredictorTab`, fed from the exact
 * localStorage keys the main app writes (`marks`, `marksStats`, `attendance`)
 * and its per-course predictor state store, so the page and the app are one
 * context, not a copy. "Semester courses" is the full Fall/Winter catalog with
 * pooled class statistics.
 *
 * A `storage` listener keeps the tab live when the main app syncs in another
 * tab of the same origin.
 */
export default function PredictorStudio() {
  const [view, setView] = useState<StudioView>("mine");
  const [semester, setSemester] = useState<PredictorSemester>(PREDICTOR_PUBLIC_SEMESTER);
  const [marksData, setMarksData] = useState<object>({});
  const [marksStats, setMarksStats] = useState<Record<string, unknown>>({});
  const [attendance, setAttendance] = useState<unknown[]>([]);

  useEffect(() => {
    const hydrate = () => {
      setMarksData(storage.marks.get() ?? {});
      setMarksStats((storage.marksStats.get() as Record<string, unknown> | null) ?? {});
      setAttendance(storage.attendance.get()?.attendance ?? []);
    };
    hydrate();

    const onStorage = () => hydrate();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl<StudioView>
          options={[
            { value: "mine", label: "My courses", icon: <Sparkles className="w-3.5 h-3.5" /> },
            { value: "semester", label: "Semester courses", icon: <GraduationCap className="w-3.5 h-3.5" /> },
          ]}
          value={view}
          onChange={setView}
        />

        {view === "semester" ? (
          <div className="flex items-center gap-1.5">
            {PREDICTOR_SEMESTERS.map((option) => (
              <button
                key={option.vtopId}
                type="button"
                aria-pressed={semester.vtopId === option.vtopId}
                onClick={() => setSemester(option)}
                className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer active:scale-[0.97] ${
                  semester.vtopId === option.vtopId
                    ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-500"
                    : "bg-surface border-border-strong text-muted-foreground hover:text-text-heading"
                }`}
              >
                {option.shortLabel}
              </button>
            ))}
          </div>
        ) : (
          <ToneBadge tone="zinc" className="self-start sm:self-auto">
            From your saved session
          </ToneBadge>
        )}
      </div>

      {view === "mine" ? (
        <MarksPredictorTab marksData={marksData} marksStats={marksStats} attendance={attendance} />
      ) : (
        <SemesterCatalogTab semester={semester} />
      )}
    </div>
  );
}
