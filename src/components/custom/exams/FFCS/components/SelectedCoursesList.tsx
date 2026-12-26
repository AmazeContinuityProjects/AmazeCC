"use client";

import { ListOrdered, Trash2, Users } from "lucide-react";
import type { AddedCourse } from "@/lib/ffcsTypes";
import { getCourseBadgeProps } from "@/lib/ffcsConstants";
import { getBatchColorClass } from "@/lib/utils";
import { FacultyAvatar, VitfacReviewPill } from "./FacultyAvatar";
import { CourseTypeChips } from "./CourseTypeChips";
import { groupSelectedCourses, type SelectedCourseGroup } from "../logic/groupSelectedCourses";

// Re-exported for existing importers; the definitions live in their own
// modules so neither the list component nor these get dragged into a
// route's initial bundle by accident.
export { groupSelectedCourses };
export type { SelectedCourseGroup };

type FacultyInfo = { display: string; title: string };

type SelectedCoursesListProps = {
  courses: AddedCourse[];
  title?: string;
  modern?: boolean;
  onRemove?: (courseIds: string[]) => void;
  onFacultyClick?: (course: SelectedCourseGroup) => void;
  /**
   * Per-course faculty ranking ("I'd rather have Prof A than Prof B").
   *
   * Omitted in views that do not generate — the share view and the attendance
   * grid show a finished plan, where an ordering control would imply an edit
   * the surrounding screen cannot make.
   */
  onPriorityClick?: (course: SelectedCourseGroup) => void;
  /** Course codes the student has already ordered faculties for. */
  priorityCodes?: readonly string[];
  onReviewClick?: (faculty: { name: string; employeeId?: string; courseCode: string }) => void;
  getFacultyInfo?: (course: SelectedCourseGroup, rawHalves: AddedCourse[]) => FacultyInfo;
  onClear?: () => void;
};

export default function SelectedCoursesList({
  courses,
  title = "Selected Courses",
  modern = true,
  onRemove,
  onFacultyClick,
  onPriorityClick,
  priorityCodes,
  onReviewClick,
  getFacultyInfo,
  onClear,
}: SelectedCoursesListProps) {
  const groupedCourses = groupSelectedCourses(courses);
  const totalCredits = groupedCourses.reduce((sum, course) => sum + parseFloat(course.credits || "0"), 0);

  const renderFaculty = (course: SelectedCourseGroup, rawHalves: AddedCourse[]) => {
    const employeeId = rawHalves[0]?.employeeId || course.employeeId;
    const facultyInfo = getFacultyInfo?.(course, rawHalves);
    return (
      <div className="flex items-center gap-2 min-w-0">
        <FacultyAvatar employeeId={employeeId} name={course.faculty} size="xs" tone="blue" />
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {onFacultyClick ? (
            <button
              type="button"
              onClick={() => onFacultyClick(course)}
              title={facultyInfo?.title ?? course.faculty}
              className="relative hit-expand flex items-center gap-1.5 text-sm text-text-heading/80 hover:text-primary hover:underline underline-offset-4 transition-colors cursor-pointer max-w-full min-w-0 rounded"
            >
              <span className="truncate">{course.faculty}</span>
              {facultyInfo && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-md bg-surface-secondary/70 border border-border-strong/70 text-muted-foreground shrink-0">
                  <Users className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
                  <span>{facultyInfo.display}</span>
                </span>
              )}
            </button>
          ) : (
            <span className="text-sm text-text-heading/80 truncate" title={course.faculty || "Faculty unstated"}>
              {course.faculty || "Faculty unstated"}
            </span>
          )}
          {onReviewClick && (
            <VitfacReviewPill
              employeeId={employeeId}
              name={course.faculty}
              onClick={(event) => {
                event.stopPropagation();
                onReviewClick({ name: course.faculty, employeeId, courseCode: course.code });
              }}
            />
          )}
        </div>
      </div>
    );
  };

  const renderBatches = (course: SelectedCourseGroup, compact = false) =>
    course.batches.map((batch) => (
      <span
        key={batch}
        className={`${compact ? "text-xs px-1.5" : "text-xs px-2"} font-bold py-0.5 rounded-md border ${getBatchColorClass(batch)}`}
      >
        {batch}
      </span>
    ));

  /**
   * The ordering control, shown once per course wherever an action column
   * already exists. A filled badge means the student has actually ranked this
   * course's faculties — without that tell, the button reads as decoration
   * rather than as a saved preference.
   */
  const renderPriorityAction = (course: SelectedCourseGroup) => {
    if (!onPriorityClick) return null;
    const ranked = priorityCodes?.includes(course.code);
    return (
      <button
        type="button"
        onClick={() => onPriorityClick(course)}
        title={ranked ? "Edit faculty priority" : "Set faculty priority"}
        aria-label={ranked ? `Edit faculty priority for ${course.code}` : `Set faculty priority for ${course.code}`}
        className={`relative transition-colors ${
          ranked ? "text-primary hover:text-primary" : "text-muted-foreground text-primary"
        }`}
      >
        <ListOrdered className="w-4 h-4" />
        {ranked && (
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h2 className="text-balance text-xl font-bold text-text-heading flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {title}
          <span className="bg-secondary text-secondary-foreground text-xs py-1 px-2.5 rounded-[10px] border border-border-ink whitespace-nowrap min-h-9">
            Total Credits: {totalCredits}
          </span>
        </h2>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-danger-foreground hover:bg-danger-surface px-3 py-1.5 rounded-lg transition-colors text-sm font-medium flex items-center gap-2 print:hidden whitespace-nowrap ml-auto"
          >
            <Trash2 className="w-4 h-4" /> Clear All
          </button>
        )}
      </div>

      <div className="block md:hidden space-y-3 print:hidden">
        {groupedCourses.map((course) => {
          const rawHalves = courses.filter((half) => course.ids.includes(half.id));
          const badgeProps = getCourseBadgeProps(course.color, modern);
          return (
            <div
              key={course.id}
              className="p-3.5 rounded-2xl bg-surface border border-border-strong shadow-2xs space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className={badgeProps.className} style={badgeProps.style}>
                      {course.code}
                    </div>
                    <CourseTypeChips typesInput={course.type} size="sm" compactText />
                    <span className="text-xs text-muted-foreground font-semibold bg-surface-secondary/70 px-1.5 py-0.5 rounded border border-border-strong/50">
                      {course.credits} cr
                    </span>
                    {renderBatches(course, true)}
                  </div>
                  <h3
                    className="text-xs sm:text-sm font-bold text-text-heading leading-snug line-clamp-2"
                    title={course.title}
                  >
                    {course.title}
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {renderPriorityAction(course)}
                  {onRemove && (
                    <button
                      type="button"
                      onClick={() => onRemove(course.ids)}
                      className="text-muted-foreground hover:text-danger-foreground p-1.5 rounded-lg hover:bg-danger-surface transition-colors relative hit-expand touch-press"
                      title="Remove Course"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-strong/40">
                {renderFaculty(course, rawHalves)}
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1 items-center">
                  {course.slots.map((slot) => (
                    <span
                      key={slot}
                      className="bg-accent/50 border border-border-strong text-text-heading/80 text-xs px-1.5 py-0.5 rounded-md"
                    >
                      {slot}
                    </span>
                  ))}
                </div>
                <div
                  className="text-[12px] text-muted-foreground font-medium truncate shrink-0 max-w-[140px]"
                  title={course.venue}
                >
                  📍 {course.venue}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden md:block overflow-x-auto scrollbar-none">
        <table className="w-full text-left min-w-[600px]">
          <thead>
            <tr className="border-b border-border-strong">
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Course</th>
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Type</th>
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Faculty</th>
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Slots</th>
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Venue</th>
              <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Credits</th>
              {(onRemove || onPriorityClick) && (
                <th className="py-3 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider text-right print:hidden">
                  Action
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {groupedCourses.map((course) => {
              const rawHalves = courses.filter((half) => course.ids.includes(half.id));
              const badgeProps = getCourseBadgeProps(course.color, modern);
              return (
                <tr key={course.id} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-3">
                      <div className={badgeProps.className} style={badgeProps.style}>
                        {course.code}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-muted-foreground text-xs max-w-xs">{course.title}</p>
                        {renderBatches(course)}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-sm text-text-heading/80">
                    <CourseTypeChips typesInput={course.type} />
                  </td>
                  <td className="py-3 px-2">{renderFaculty(course, rawHalves)}</td>
                  <td className="py-3 px-2">
                    <div className="flex flex-wrap gap-1">
                      {course.slots.map((slot) => (
                        <span
                          key={slot}
                          className="bg-accent/50 border border-border-strong text-text-heading/80 text-xs px-1.5 py-0.5 rounded-md"
                        >
                          {slot}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-2 text-sm text-text-heading/80 max-w-xs">{course.venue}</td>
                  <td className="py-3 px-2 text-sm text-text-heading/80">{course.credits}</td>
                  {(onRemove || onPriorityClick) && (
                    <td className="py-3 px-2 text-right print:hidden">
                      <div className="inline-flex items-center gap-0.5">
                        {renderPriorityAction(course)}
                        {onRemove && (
                          <button
                            type="button"
                            onClick={() => onRemove(course.ids)}
                            className="text-muted-foreground hover:text-danger-foreground transition-colors p-2"
                            title="Remove Course"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
