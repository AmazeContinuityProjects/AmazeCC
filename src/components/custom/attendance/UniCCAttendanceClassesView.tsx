"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Building2, Calendar, Clock, HelpCircle, X } from "lucide-react";
import {
  ATTENDANCE_DAYS,
  buildAttendanceDayCardsMap,
  getTodayAttendanceDay,
  type AttendanceDay,
} from "@/lib/attendanceTimetable";
import { clickable } from "@/lib/a11y";
import { calculateMissableClasses, calculateRequiredClasses } from "@/lib/attendanceCalculators";

const TimetableGrid = dynamic(() => import("./TimetableGrid"));

export interface UniCCAttendanceClassesViewProps {
  attendance: any[];
  targetAttendance: number;
  decimalValues?: boolean;
  saturdayOverride?: string;
  onOpenCourse: (courseCode: string) => void;
  onOpenPredictor?: () => void;
}

function parseNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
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

function isClassOngoing(time: string | undefined, activeDay: AttendanceDay): boolean {
  if (!time || !activeDay) return false;
  const today = getTodayAttendanceDay();
  if (today !== activeDay) return false;
  const [startStr, endStr] = time.split("-").map((t) => t.trim());
  if (!startStr || !endStr) return false;
  const parseTime = (str: string) => {
    const [hour, minute] = str.split(":").map(Number);
    if (!Number.isFinite(hour)) return null;
    const d = new Date();
    let h = hour;
    if (h < 8) h += 12;
    d.setHours(h, Number.isFinite(minute) ? minute : 0, 0, 0);
    return d;
  };
  const start = parseTime(startStr);
  const end = parseTime(endStr);
  if (!start || !end) return false;
  const now = new Date();
  return now >= start && now <= end;
}

function AttendanceRing({ percentage, label, target }: { percentage: number; label: string; target: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const strokeColor = percentage < target ? "#EF4444" : percentage < Math.max(target + 10, 85) ? "#FACC15" : "#22C55E";

  return (
    <div className="ml-4 flex w-24 shrink-0 flex-col items-center justify-center sm:w-28">
      <div className="relative h-24 w-24 sm:h-28 sm:w-28">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#CBD5E1" strokeWidth="8" className="opacity-40" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums text-text-heading sm:text-base">
          {label}
        </span>
      </div>
      <p className="mt-1.5 text-center text-xs font-semibold text-text-secondary">Attendance</p>
    </div>
  );
}

/**
 * UniCC Weekly Attendance day-view cards + Timetable popup modal.
 *
 * Mirrors `/home/sugeethjsa/GitHub/arya4930/UniCC` (`attendanceTabs.tsx` and
 * `courseCard.tsx`): circular attendance ring, bunk/need guidance line, no
 * "All Courses" list, and a popup modal for the full weekly timetable.
 */
export default function UniCCAttendanceClassesView({
  attendance,
  targetAttendance = 75,
  decimalValues = false,
  saturdayOverride,
  onOpenCourse,
  onOpenPredictor,
}: UniCCAttendanceClassesViewProps) {
  const dayCardsMap = useMemo(
    () => buildAttendanceDayCardsMap(attendance, undefined, saturdayOverride),
    [attendance, saturdayOverride],
  );

  const daysWithClasses = useMemo(
    () => ATTENDANCE_DAYS.filter((day) => (dayCardsMap[day] || []).length > 0),
    [dayCardsMap],
  );

  const initialDay = useMemo<AttendanceDay>(() => {
    const today = getTodayAttendanceDay();
    if (daysWithClasses.includes(today)) return today;
    return daysWithClasses[0] ?? today;
  }, [daysWithClasses]);

  const [selectedDay, setSelectedDay] = useState<AttendanceDay>(initialDay);
  const [showTimetable, setShowTimetable] = useState(false);

  const activeDay = daysWithClasses.includes(selectedDay) ? selectedDay : initialDay;
  const dayClasses = dayCardsMap[activeDay] || [];

  if (!attendance || attendance.length === 0 || daysWithClasses.length === 0) {
    return (
      <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
        No scheduled classes found for the current attendance data.
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setShowTimetable(true)}
          aria-label="Open timetable"
          title="Open timetable"
          className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
        >
          <Calendar className="h-4 w-4" />
        </button>

        <h1 className="text-center text-xl font-bold text-text-heading">Weekly Attendance</h1>

        {onOpenPredictor && (
          <button
            type="button"
            onClick={onOpenPredictor}
            aria-label="Open attendance predictor"
            title="Attendance predictor"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Select day">
        {daysWithClasses.map((day) => {
          const isSelected = activeDay === day;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedDay(day)}
              className={`rounded-md px-4 py-2 text-sm font-medium transition-colors md:text-base ${
                isSelected
                  ? "bg-primary text-primary-foreground"
                  : "border border-border-muted bg-surface-secondary text-text-secondary hover:bg-surface-hover"
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {dayClasses.map((cls, idx) => {
          const code = resolveCourseCode(cls);
          const title = resolveCourseTitle(cls);
          const pct = resolveCoursePct(cls);
          const { attended, total } = resolveCourseCounts(cls);
          const faculty = resolveFaculty(cls);
          const venue = String(cls?.slotVenue || cls?.venue || "");
          const slotName = String(cls?.slotName || "");
          const time = String(cls?.time || "");
          const lab = slotName.startsWith("L");
          const ongoing = isClassOngoing(time, activeDay);
          const pctLabel =
            decimalValues && total > 0 ? `${((attended / total) * 100).toFixed(1)}%` : `${Math.round(pct)}%`;

          let guidance: { tone: string; text: string } | null = null;
          if (total > 0 && targetAttendance > 0 && targetAttendance < 100) {
            const neededRaw = calculateRequiredClasses(attended, total, targetAttendance);
            if (neededRaw > 0) {
              const needed = lab ? Math.ceil(neededRaw / 2) : neededRaw;
              guidance = {
                tone: "text-red-500 dark:text-red-400",
                text: `Need to attend ${needed} more ${lab ? (needed > 1 ? "labs" : "lab") : needed > 1 ? "classes" : "class"} to reach ${targetAttendance}%.`,
              };
            } else {
              const canMissRaw = calculateMissableClasses(attended, total, targetAttendance);
              const canMiss = lab ? Math.floor(canMissRaw / 2) : canMissRaw;
              if (canMiss <= 0) {
                guidance = {
                  tone: "text-yellow-500 dark:text-yellow-400",
                  text: `You are on the edge! Attend the next ${lab ? "lab" : "class"}.`,
                };
              } else {
                guidance = {
                  tone: "text-green-500 dark:text-green-400",
                  text: `Can miss ${canMiss} ${lab ? (canMiss !== 1 ? "labs" : "lab") : canMiss !== 1 ? "classes" : "class"} and stay above ${targetAttendance}%.`,
                };
              }
            }
          }

          return (
            <div
              key={`${code}-${slotName}-${idx}`}
              {...clickable(() => code && onOpenCourse(code))}
              className={`unicc-stat-card flex h-full cursor-pointer flex-col justify-between p-4 ${
                ongoing ? "ring-2 ring-yellow-300 dark:ring-yellow-500/70" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div>
                    <h3 className="text-lg font-semibold leading-snug text-text-heading">{title}</h3>
                    {slotName && <p className="text-sm text-text-muted">{slotName}</p>}
                  </div>

                  <div className="space-y-1 text-sm text-text-secondary">
                    {venue && (
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 shrink-0 text-text-muted" />
                        <span>{venue}</span>
                      </div>
                    )}
                    {time && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 shrink-0 text-text-muted" />
                        <span>{time}</span>
                      </div>
                    )}
                    {faculty && (
                      <p className="truncate">
                        <strong>Faculty:</strong> {faculty}
                      </p>
                    )}
                    <p>
                      <strong>Classes Attended:</strong>{" "}
                      <span className="font-semibold tabular-nums">
                        {attended}/{total}
                      </span>
                    </p>
                  </div>

                  {guidance && <p className={`text-sm ${guidance.tone}`}>{guidance.text}</p>}
                </div>

                <AttendanceRing percentage={pct} label={pctLabel} target={targetAttendance} />
              </div>
            </div>
          );
        })}
      </div>

      {showTimetable && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Weekly timetable"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setShowTimetable(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-border-muted bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowTimetable(false)}
              aria-label="Close timetable"
              className="absolute right-3 top-3 rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-hover"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="mb-3 pr-10 text-lg font-bold text-text-heading">Weekly Timetable</h2>
            <TimetableGrid attendance={attendance} />
          </div>
        </div>
      )}
    </div>
  );
}
