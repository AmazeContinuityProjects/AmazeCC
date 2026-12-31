"use client";

/**
 * The attendance timetable sheet.
 *
 * Derives a `theoryPeriods` / `labPeriods` skeleton out of the unified timetable's
 * generated flat slot map and
 * hands it to the common `TimetableView`, which decides between the vertical
 * mobile heatmap and the full horizontal grid. This file owns only the two
 * things that are genuinely attendance-specific: the VTOP-to-courses conversion
 * (with its stable per-course colours) and the export buttons.
 *
 * ## What was removed
 *
 * The previous version carried a second, never-called copy of the grid
 * (`renderTraditionalGrid`), a `grid[day][slot]` matrix that only that copy
 * read, six unused class-name constants, an unused `fmtRange`, an unused
 * `buildCell`, and a `beforeLunch` / `afterLunch` split computed and thrown
 * away. All of it is now the one shared component.
 *
 * The period projection itself is unchanged and is still the one place the
 * day-scoped `slotMap` is walked directly: Monday supplies the skeleton, every
 * other day is projected onto it by matching **time strings**, with a ±7 minute
 * start-time fallback.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Download, Printer } from "lucide-react";
import { useAtomValue } from "jotai";
import type { AddedCourse } from "@amazecontinuityprojects/amazeui";
import type { NormalizedCourse } from "@/types/course";
import { normalizeCourse, normalizeSlots } from "@/lib/courseNormalizer";
import { unifiedAcademicsAtom } from "@/store";
import { DAY_ORDER, SLOT_MAP } from "@/lib/generated/timetable";
import { downloadModernTimetableImage } from "@/lib/exportTimetable";
import { downloadElementImage } from "@/lib/imageDownload";
import { useTheme } from "next-themes";
import { TimetableView, type AttendanceTone } from "../timetable";
import { buildPeriodSkeleton } from "../timetable/periodSkeleton";

/**
 * The planner's own course list, shared rather than copied.
 *
 * It already renders a card list under `md` and a table above it, so the
 * attendance sheet gets a usable phone layout for free — the hand-rolled
 * `min-w-[700px]` table this replaces could not be read without scrolling
 * sideways on a phone. Loaded lazily, exactly as the FFCS tab loads it, so
 * its vitfac dependency stays out of the home route's initial bundle.
 */
const SelectedCoursesList = dynamic(() => import("../exams/FFCS/components/SelectedCoursesList"), { ssr: false });

/** Day order from the unified timetable vocabulary. */
const DAYS = DAY_ORDER as readonly string[];

/**
 * One colour per course code, assigned on first appearance and then memoised in
 * `colorMap` so every row of the same course shares a fill. The other two
 * timetables assign by array position, which reshuffles when a course is
 * removed. These are colour *keys*; the display colour comes from
 * `courseColorClass()` (src/lib/courseColors.ts).
 */
const ATT_COLORS = [
  "bg-primary",
  "bg-primary",
  "bg-mint",
  "bg-sky-500",
  "bg-ochre",
  "bg-pink-500",
  "bg-primary",
  "bg-teal-500",
  "bg-cyan-600",
  "bg-fuchsia-500",
  "bg-lime-500",
  "bg-violet-600",
];

function convertToAddedCourses(data: (NormalizedCourse | any)[]): AddedCourse[] {
  const colorMap: Record<string, string> = {};
  let colorIdx = 0;
  return (data || []).map((c: any) => {
    const norm = normalizeCourse(c);
    const code = norm.code || c.courseCode || c.code || "";
    if (!colorMap[code]) colorMap[code] = ATT_COLORS[colorIdx++ % ATT_COLORS.length];
    const facultyStr =
      typeof c.faculty === "object"
        ? c.faculty?.raw || c.faculty?.name || ""
        : c.faculty || norm.faculty?.raw || norm.faculty?.name || "";
    const slots = norm.slots.length > 0 ? norm.slots : normalizeSlots(c.slotName || c.slotDisplay);

    return {
      id: `att-${code}`,
      code,
      title: norm.title || c.courseTitle || c.title || "",
      slots,
      faculty: facultyStr,
      venue: norm.venue || c.slotVenue || "",
      credits: String(norm.credits ?? c.credits ?? "0"),
      type: norm.componentType || c.courseType || "",
      color: colorMap[code],
    };
  });
}

export default function TimetableVtop({
  attendance,
  embedded = false,
}: {
  attendance?: (NormalizedCourse | any)[];
  /** Inside a sheet that has its own title and export buttons: hide this header. */
  embedded?: boolean;
}) {
  const captureRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const effectiveAttendance = attendance && attendance.length > 0 ? attendance : unifiedAcademics?.courses || [];

  const { theme, resolvedTheme } = useTheme();
  const currentTheme = resolvedTheme || theme || "light";

  /**
   * The export palette is read from the document root, which changes with the
   * resolved theme. Resolve it in one memo instead of on every render — reading
   * `getComputedStyle` during render forces a style recalculation on a component
   * that re-renders for unrelated state (the download flag, the atom value).
   */
  const { themeBgColor, themeHtmlClass } = useMemo(() => {
    if (typeof document === "undefined") {
      return { themeBgColor: "#ffffff", themeHtmlClass: currentTheme };
    }
    const rootStyles = getComputedStyle(document.documentElement);
    return {
      themeBgColor: rootStyles.getPropertyValue("--background").trim() || "#ffffff",
      themeHtmlClass: document.documentElement.className || currentTheme,
    };
  }, [currentTheme]);

  const slotMap = useMemo(() => SLOT_MAP, []);

  const { theoryPeriods, labPeriods } = useMemo(() => {
    // The one projection of the generated slot map onto a period skeleton. The social
    // grid draws the same week through the same skeleton, so it lives in one
    // place — see `timetable/periodSkeleton.ts`.
    const skeleton = buildPeriodSkeleton(slotMap);
    return { theoryPeriods: skeleton.theoryPeriods, labPeriods: skeleton.labPeriods };
  }, [slotMap]);

  const addedCourses = useMemo(() => convertToAddedCourses(effectiveAttendance), [effectiveAttendance]);

  const handlePrint = useCallback(async () => {
    setIsDownloading(true);
    try {
      const { downloadPrintDossierPdf } = await import("@/lib/formDossier");
      await downloadPrintDossierPdf({
        timetableName: "Class Schedule",
        courses: addedCourses,
        theoryPeriods,
        labPeriods,
        viewMode: "horizontal",
        masterCourses: [],
        themeHtmlClass,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsDownloading(false);
    }
  }, [addedCourses, theoryPeriods, labPeriods, themeHtmlClass]);

  const handleDownloadImage = useCallback(async () => {
    setIsDownloading(true);
    try {
      await downloadModernTimetableImage({
        timetableName: "Class Schedule",
        courses: addedCourses,
        theoryPeriods,
        labPeriods,
        viewMode: "horizontal",
        format: "jpg",
        themeBgColor: currentTheme === "light" ? "#ffffff" : "#090d16",
        includeCourseList: true,
      });
    } catch (err) {
      console.warn("Modern JPEG timetable export failed, trying live capture fallback:", err);
      if (captureRef.current) {
        try {
          await downloadElementImage(captureRef.current, "Timetable_FFCS", {
            format: "jpg",
            backgroundColor: themeBgColor,
          });
        } catch (fallbackErr) {
          console.error(fallbackErr);
        }
      }
    } finally {
      setIsDownloading(false);
    }
  }, [addedCourses, theoryPeriods, labPeriods, currentTheme, themeBgColor]);

  // Saturday and Sunday columns only when a course meets then (owner: hide
  // empty weekend days).
  const visibleDays = useMemo(() => {
    const used = new Set(addedCourses.flatMap((c: any) => (c.slots || []).map(String)));
    return DAYS.filter(
      (d) => (d !== "SAT" && d !== "SUN") || Object.keys((slotMap as any)?.[d] || {}).some((slot) => used.has(slot)),
    );
  }, [addedCourses, slotMap]);

  /**
   * One row per course code, for the shared course list.
   *
   * `SelectedCoursesList` merges the rows it is given per code and *sums*
   * their credits — correct for the planner, where a theory half and a lab
   * half each carry their own share, but attendance rows each carry the
   * course's full credit, so passing them straight in would double-count a
   * course that runs as both. The list's own grouper still does the merging;
   * this only guarantees it sees each course once.
   */
  const uniqueAddedCourses = useMemo(() => {
    const seen = new Set<string>();
    return addedCourses.filter((c) => {
      if (seen.has(c.code)) return false;
      seen.add(c.code);
      return true;
    });
  }, [addedCourses]);

  /** Feeds the vertical cell sheet, which the planner has no equivalent of. */
  const attendanceByCourse = useMemo(() => {
    const map: Record<string, AttendanceTone> = {};
    effectiveAttendance.forEach((c: any) => {
      const norm = normalizeCourse(c);
      const code = norm.code || c.courseCode || c.code;
      if (!code) return;
      const rawPct = norm.attendance?.attendancePercentage ?? c.attendancePercentage;
      const pct = typeof rawPct === "number" ? rawPct : parseInt(String(rawPct ?? ""));
      if (!Number.isFinite(pct)) return;
      // Same thresholds as `lib/attendanceTimetable.ts`.
      map[code] = {
        percentage: String(Math.round(pct)),
        cls: pct < 50 ? "low" : pct < 75 ? "medium" : "high",
      };
    });
    return map;
  }, [effectiveAttendance]);

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Top Header */}
      <div
        className={`flex flex-col justify-between gap-3 border-b border-border-muted pb-3 sm:flex-row sm:items-center ${embedded ? "hidden" : ""}`}
      >
        <div>
          <h2 className="font-outfit text-lg font-bold text-text-heading">Class Schedule</h2>
          <p className="text-xs text-text-muted">View course slots, venues, and export the full grid.</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleDownloadImage}
            disabled={isDownloading}
            className="cursor-pointer relative hit-expand rounded-[10px] border-2 border-border-ink bg-mint p-2.5 text-obsidian shadow-brutal-sm brutal-press disabled:opacity-50"
            title="Download JPEG"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            onClick={handlePrint}
            disabled={isDownloading}
            className="cursor-pointer relative hit-expand rounded-[10px] border-2 border-border-ink bg-primary p-2.5 text-primary-foreground shadow-brutal-sm brutal-press disabled:opacity-50"
            title="Download PDF"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Timetable Contents — captureRef spans the grid and the reference table,
          and the view switcher inside TimetableView is marked export chrome. */}
      <div ref={captureRef} className="w-full max-w-full space-y-6">
        <TimetableView
          courses={addedCourses}
          theoryPeriods={theoryPeriods}
          labPeriods={labPeriods}
          days={visibleDays.map((d) => ({ id: d.toLowerCase(), name: d }))}
          attendanceByCourse={attendanceByCourse}
          className="w-full"
        />

        {/* Course Reference — the planner's own list, shared rather than a
            second copy of it. Its `md` breakpoint is the phone split: cards
            under it, the table above, so this reads on a phone without the
            sideways scroll the old fixed-width table forced. */}
        {uniqueAddedCourses.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-border-ink bg-surface shadow-sm dark:bg-[#03070e]">
            <div className="p-4">
              <SelectedCoursesList courses={uniqueAddedCourses} title="Course Reference" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
