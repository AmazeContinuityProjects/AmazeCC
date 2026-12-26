"use client";
import SelectField from "../shared/primitives/SelectField";

/**
 * The common timetable.
 *
 * One entry point for every course timetable in the app, and the reason there
 * are not three near-identical grids: `TimetableView` owns the view choice and
 * hands the same `courses` / `theoryPeriods` / `labPeriods` triple to either
 * renderer.
 *
 *   - **vertical** — the mobile heatmap: days across the top, times down the
 *     left, one cell per (day, band), tap a cell for a detail sheet.
 *   - **horizontal** — the long-standing amazeui grid, unchanged.
 *
 * ## Why this is a local component and not an amazeui one
 *
 * The real grid lives in `@amazecontinuityprojects/amazeui`, whose source is a
 * separate repository that is not part of this workspace. Putting the vertical
 * view there would be the only way to guarantee *one* copy for every consumer,
 * but it could not be built or tested from here — so the vertical renderer and
 * this switcher live locally and the horizontal half still delegates upstream.
 * The alternative was a fifth inline copy of the grid, which is what
 * `FFCSTimetableTab.tsx` already had.
 *
 * ## Auto-applied
 *
 * `timetableViewMode` defaults to `"auto"`, so a phone gets the vertical
 * heatmap and a desktop gets the horizontal grid with no per-surface wiring.
 * `forceView` opts a surface out — used by the FFCS compare previews, which
 * render three grids side by side at 85% and have no room for a switcher.
 */

import { useMemo, type ReactNode } from "react";
import { cn, type AddedCourse, type GapDetail, type TimetablePeriod } from "@amazecontinuityprojects/amazeui";
import type { NormalizedCourse } from "@/types/course";
import { normalizeCourse, normalizeSlots } from "@/lib/courseNormalizer";
import { SegmentedControl } from "../shared/primitives";
import HorizontalTimetableGrid from "./HorizontalTimetableGrid";
import VerticalTimetableGrid from "./VerticalTimetableGrid";
import {
  useTimetableViewMode,
  type CellDensity,
  type ResolvedView,
  type TimetableViewMode,
} from "./useTimetableViewMode";
import type { AttendanceTone } from "./SlotDetailSheet";

const MODE_OPTIONS: readonly {
  value: TimetableViewMode;
  label: string;
  title: string;
}[] = [
  { value: "auto", label: "Auto", title: "Vertical on phones, modern grid on larger screens" },
  { value: "vertical", label: "Vertical", title: "Mobile heatmap" },
  { value: "horizontal", label: "Modern Grid", title: "Modern university schedule grid (matching the JPG export)" },
  { value: "classic", label: "Classic Grid", title: "Original legacy horizontal grid" },
];

/**
 * Text-only, deliberately. The house `SegmentedControl` hides an option's label
 * whenever an icon is passed (`hidden xs:inline`) and this project defines no
 * `xs` breakpoint, so an icon here would render three bare glyphs.
 */
const DENSITY_OPTIONS: readonly {
  value: CellDensity;
  label: string;
  title: string;
}[] = [
  { value: "full", label: "Full", title: "Show the course code in every cell" },
  { value: "compact", label: "Compact", title: "Slot only, sized to fit the screen" },
];

export interface TimetableViewProps {
  courses: (AddedCourse | NormalizedCourse | any)[];
  theoryPeriods: TimetablePeriod[];
  labPeriods: TimetablePeriod[];
  days?: { id: string; name: string }[];
  blockedSlots?: Set<string>;
  /** Present only where a tap has always meant "rule this slot out" (FFCS). */
  onToggleBlockSlot?: (slot: string) => void;
  selectedGapDetails?: GapDetail[] | null;
  title?: string;
  showLegend?: boolean;
  className?: string;
  /**
   * Pin the view and hide the switcher. For read-only previews — a friend's
   * timetable, the 3-up generator compare — where switching would be confusing
   * or physically impossible.
   */
  forceView?: ResolvedView;
  /**
   * Force a cell density. Left unset, it follows the setting — on a phone,
   * compact until the user picks one — and the in-grid toggle; set it to pin a
   * surface regardless of the setting.
   */
  cellDensity?: CellDensity;
  /** Extra classes on the horizontal grid's scroll wrapper (compare mode shrink). */
  horizontalClassName?: string;
  /** Attendance figures, so the vertical sheet can show them. */
  attendanceByCourse?: Record<string, AttendanceTone>;
  /**
   * Slot-map mode (vertical view): paint a tappable slot-name chip on every
   * cell — empty, blocked, or course — so a week with no courses is still an
   * interactive blocking map. Used by the generator's Schedule section.
   */
  showSlotNames?: boolean;
  /** Rendered under whichever view is active — e.g. the course reference table. */
  children?: ReactNode;
}

export default function TimetableView({
  courses,
  theoryPeriods,
  labPeriods,
  days,
  blockedSlots,
  onToggleBlockSlot,
  selectedGapDetails,
  title,
  showLegend = true,
  className,
  forceView,
  cellDensity,
  horizontalClassName,
  attendanceByCourse,
  showSlotNames,
  children,
}: TimetableViewProps) {
  const { mode, setMode, density, setDensity, resolved, isMobile } = useTimetableViewMode();
  const view: ResolvedView | null = forceView ?? resolved;
  const activeDensity: CellDensity = cellDensity ?? density;

  const adaptedCourses = useMemo<AddedCourse[]>(() => {
    return (courses || []).map((c: any) => {
      if (c && c.color && Array.isArray(c.slots) && typeof c.faculty === "string") return c as AddedCourse;
      const norm = normalizeCourse(c);
      const code = norm.code || c.code || c.courseCode || "";
      const facultyStr =
        typeof c.faculty === "object"
          ? c.faculty?.raw || c.faculty?.name || ""
          : c.faculty || norm.faculty.raw || norm.faculty.name || "";
      const slots = norm.slots.length > 0 ? norm.slots : normalizeSlots(c.slots || c.slotName || c.slotDisplay);

      return {
        id: norm.id || c.id || `att-${code}`,
        code,
        title: norm.title || c.title || c.courseTitle || "",
        slots,
        faculty: facultyStr,
        venue: norm.venue || c.venue || c.slotVenue || "",
        credits: String(norm.credits ?? c.credits ?? "0"),
        type: norm.componentType || c.type || c.courseType || "",
        color: c.color || c.ffcs?.color || "bg-primary",
      };
    });
  }, [courses]);

  // The horizontal grid has its own fixed cell shape; a density choice would be
  // meaningless there, so the control only appears where it does something.
  const showDensity = !forceView && (view === "vertical" || view === null);

  return (
    <div className={cn("space-y-4", className)}>
      {!forceView && (
        <div
          // Stripped by `downloadElementImage` / `exportableHtml` so the
          // switcher never lands in a shared PNG or printout.
          data-export-chrome
          className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="min-w-0">
            {title && <h3 className="font-outfit text-base font-bold text-text-heading">{title}</h3>}
            {/* Hidden on phones: the View dropdown says it (owner: declutter). */}
            <p className={cn("text-xs font-medium text-text-muted", isMobile && "sr-only")}>
              {mode === "auto"
                ? isMobile
                  ? "Auto · showing the vertical view on this phone"
                  : "Auto · showing the modern grid on this screen"
                : mode === "vertical"
                  ? "Pinned to the vertical view"
                  : mode === "classic"
                    ? "Pinned to the classic grid"
                    : "Pinned to the modern grid"}
            </p>
          </div>
          {isMobile ? (
            // Phones: one row, a View dropdown and the density toggle. The
            // four-way segmented control did not fit 390px ("Classic" cut off).
            <div className="flex items-center gap-2">
              <SelectField
                aria-label="Timetable view"
                size="xl"
                searchable={false}
                className="min-w-0 flex-1"
                value={mode}
                options={MODE_OPTIONS.map((o) => ({ value: o.value, label: `View: ${o.label}` }))}
                onChange={setMode}
              />
              {showDensity && (
                <SegmentedControl options={DENSITY_OPTIONS} value={activeDensity} onChange={setDensity} />
              )}
            </div>
          ) : (
            <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
              <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} grow scroll />
              {showDensity && (
                <SegmentedControl
                  options={DENSITY_OPTIONS}
                  value={activeDensity}
                  onChange={setDensity}
                  grow
                  scroll
                  className="max-w-[14rem]"
                />
              )}
            </div>
          )}
        </div>
      )}

      {view === null ? (
        // Both inputs to the auto decision land after mount, so hold a stable
        // box rather than painting the wrong grid and flipping.
        <div className="h-72 animate-pulse rounded-xl bg-surface-secondary" aria-hidden="true" />
      ) : view === "vertical" ? (
        <VerticalTimetableGrid
          courses={adaptedCourses}
          theoryPeriods={theoryPeriods}
          labPeriods={labPeriods}
          days={days}
          blockedSlots={blockedSlots}
          selectedGapDetails={selectedGapDetails}
          onToggleBlockSlot={onToggleBlockSlot}
          attendanceByCourse={attendanceByCourse}
          showSlotNames={showSlotNames}
          compact={activeDensity === "compact"}
        />
      ) : (
        <div>
          {!forceView && isMobile && (
            <div className="mb-2 flex items-center justify-center gap-1.5 rounded-lg border border-border-ink bg-secondary px-3 py-1.5 text-center text-xs font-bold text-secondary-foreground">
              <span>← Swipe horizontally to view the full grid →</span>
            </div>
          )}
          <div className={cn("overflow-x-auto", horizontalClassName)}>
            <HorizontalTimetableGrid
              courses={adaptedCourses}
              theoryPeriods={theoryPeriods}
              labPeriods={labPeriods}
              days={days}
              blockedSlots={blockedSlots}
              onToggleBlockSlot={onToggleBlockSlot}
              selectedGapDetails={selectedGapDetails}
              attendanceByCourse={attendanceByCourse}
              title={forceView ? title : ""}
              showLegend={showLegend}
              variant={view === "classic" ? "classic" : "modern"}
            />
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
