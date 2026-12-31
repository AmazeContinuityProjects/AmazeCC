"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Clock, MapPin, User } from "lucide-react";
import {
  ATTENDANCE_DAYS,
  buildAttendanceDayCardsMap,
  getTodayAttendanceDay,
  type AttendanceDay,
} from "@/lib/attendanceTimetable";
import { clickable } from "@/lib/a11y";
import AttendanceBar from "./AttendanceBar";

export interface UniCCAttendanceClassesViewProps {
  attendance: any[];
  targetAttendance: number;
  decimalValues?: boolean;
  saturdayOverride?: string;
  onOpenCourse: (courseCode: string) => void;
}

function parseNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function formatPct(value: number, decimalValues?: boolean): string {
  if (!Number.isFinite(value)) return "0%";
  return decimalValues ? `${value.toFixed(1)}%` : `${Math.round(value)}%`;
}

function resolveCoursePct(course: any): number {
  const raw = course?.attendancePercentage ?? course?.attendance?.percentage;
  if (raw !== undefined && raw !== null && raw !== "") {
    const parsed = parseFloat(String(raw).replace("%", ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  const attended = parseNumber(course?.attendedClasses ?? course?.attendance?.attendedClasses);
  const total = parseNumber(course?.totalClasses ?? course?.attendance?.totalClasses);
  return total > 0 ? (attended / total) * 100 : 0;
}

function resolveCourseCounts(course: any): { attended: number; total: number } {
  return {
    attended: parseNumber(course?.attendedClasses ?? course?.attendance?.attendedClasses),
    total: parseNumber(course?.totalClasses ?? course?.attendance?.totalClasses),
  };
}

function resolveCourseCode(course: any): string {
  return String(course?.courseCode || course?.code || "");
}

function resolveCourseTitle(course: any): string {
  return String(course?.courseTitle || course?.title || resolveCourseCode(course) || "Untitled Course");
}

function resolveFaculty(course: any): string {
  if (typeof course?.faculty === "object" && course?.faculty !== null) {
    return String(course.faculty.name || course.faculty.raw || "");
  }
  return String(course?.faculty || "");
}

function pctToneClass(pct: number, target: number): string {
  if (pct < Math.min(50, target)) return "text-danger";
  if (pct < target) return "text-warning";
  return "text-success";
}

/**
 * UniCC subject-wise Classes + day-order schedule view.
 *
 * Uses the existing `buildAttendanceDayCardsMap` helper and semantic midnight-blue
 * tokens so light, dark, and midnight modes all maintain crisp contrast.
 */
export default function UniCCAttendanceClassesView({
  attendance,
  targetAttendance,
  decimalValues = false,
  saturdayOverride,
  onOpenCourse,
}: UniCCAttendanceClassesViewProps) {
  const today = useMemo<AttendanceDay>(() => getTodayAttendanceDay(), []);
  const [selectedDay, setSelectedDay] = useState<AttendanceDay>(today);

  const dayCardsMap = useMemo(
    () => buildAttendanceDayCardsMap(attendance, undefined, saturdayOverride),
    [attendance, saturdayOverride],
  );

  const dayClasses = dayCardsMap[selectedDay] || [];

  const uniqueCourses = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const c of attendance || []) {
      const code = resolveCourseCode(c);
      const type = String(c?.courseType || c?.componentType || "");
      const key = `${code}::${type}`;
      if (!code || seen.has(key)) continue;
      seen.add(key);
      list.push(c);
    }
    return list;
  }, [attendance]);

  if (!attendance || attendance.length === 0) {
    return (
      <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
        No attendance courses available yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Day-order selector + selected day's schedule */}
      <section className="space-y-3" aria-label="Day schedule">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-text-heading">
            <CalendarDays className="h-4 w-4 text-primary" />
            Day View
          </h2>
          <span className="text-xs text-text-muted">
            {dayClasses.length} {dayClasses.length === 1 ? "class" : "classes"} on {selectedDay}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1" role="tablist" aria-label="Select day">
          {ATTENDANCE_DAYS.map((day) => {
            const isSelected = selectedDay === day;
            const isToday = day === today;
            const count = (dayCardsMap[day] || []).length;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedDay(day)}
                className={`flex flex-col items-center justify-center rounded-lg px-1 py-2 text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                }`}
              >
                <span>{day}</span>
                <span
                  className={`mt-0.5 text-[10px] ${
                    isSelected
                      ? "text-primary-foreground/80"
                      : isToday
                        ? "text-primary font-semibold"
                        : "text-text-muted"
                  }`}
                >
                  {count > 0 ? count : "—"}
                </span>
              </button>
            );
          })}
        </div>

        {dayClasses.length === 0 ? (
          <div className="rounded-xl border border-border-muted bg-surface p-6 text-center text-sm text-text-muted">
            No classes scheduled for {selectedDay}.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dayClasses.map((cls, idx) => {
              const code = resolveCourseCode(cls);
              const title = resolveCourseTitle(cls);
              const pct = resolveCoursePct(cls);
              const { attended, total } = resolveCourseCounts(cls);
              const faculty = resolveFaculty(cls);
              const venue = String(cls?.slotVenue || cls?.venue || "");
              const slotName = String(cls?.slotName || "");
              const time = String(cls?.time || "");

              return (
                <div
                  key={`${code}-${slotName}-${idx}`}
                  {...clickable(() => code && onOpenCourse(code))}
                  className="unicc-stat-card cursor-pointer space-y-2.5 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                        <span className="font-mono font-semibold text-primary">{code}</span>
                        {slotName && (
                          <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[11px] text-text-secondary">
                            {slotName}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 truncate text-sm font-semibold text-text-heading">{title}</h3>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-lg font-bold leading-none tabular-nums ${pctToneClass(pct, targetAttendance)}`}
                      >
                        {formatPct(pct, decimalValues)}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-text-muted">
                        {attended}/{total}
                      </p>
                    </div>
                  </div>

                  <AttendanceBar value={pct} target={targetAttendance} />

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                    {time && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {time}
                      </span>
                    )}
                    {venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {venue}
                      </span>
                    )}
                    {faculty && (
                      <span className="inline-flex min-w-0 items-center gap-1 truncate">
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{faculty}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All courses subject-wise attendance */}
      <section className="space-y-3" aria-label="All courses attendance">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-heading">All Courses</h2>
          <span className="text-xs text-text-muted">{uniqueCourses.length} courses</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {uniqueCourses.map((course, idx) => {
            const code = resolveCourseCode(course);
            const title = resolveCourseTitle(course);
            const type = String(course?.courseType || course?.componentType || "");
            const slot = String(course?.slotName || course?.slotDisplay || "");
            const pct = resolveCoursePct(course);
            const { attended, total } = resolveCourseCounts(course);

            return (
              <div
                key={`${code}-${type}-${idx}`}
                {...clickable(() => code && onOpenCourse(code))}
                className="unicc-stat-card cursor-pointer space-y-2 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                      <span className="font-mono font-semibold text-primary">{code}</span>
                      {type && <span>{type}</span>}
                      {slot && (
                        <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[11px] text-text-secondary">
                          {slot}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-sm font-semibold text-text-heading">{title}</h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`text-lg font-bold leading-none tabular-nums ${pctToneClass(pct, targetAttendance)}`}>
                      {formatPct(pct, decimalValues)}
                    </p>
                    <p className="mt-1 text-[11px] tabular-nums text-text-muted">
                      {attended}/{total}
                    </p>
                  </div>
                </div>
                <AttendanceBar value={pct} target={targetAttendance} />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
