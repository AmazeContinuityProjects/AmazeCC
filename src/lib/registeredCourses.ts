import type { AddedCourse, TimetableState } from "@/lib/ffcsTypes";
import { finalSemesterToVtopId, getSelectedFinalSemesterId } from "@/lib/ffcsReports";
import { safeStorage } from "@/lib/safeStorage";

/**
 * The registered courses the FFCS planner holds, as attendance-shaped rows.
 *
 * Every course list and weekly timetable in the app is built from VTOP
 * attendance rows. On the first days of a semester VTOP has no attendance rows
 * yet, so those views were empty exactly when a student most needs them. The
 * planner's active timetable already holds the courses the student registered
 * (pasted from VTOP or built in the planner), so it fills the gap until
 * attendance arrives.
 *
 * The rows carry the attendance fields the builders read (`courseCode`,
 * `slotName`, `courseType`, ...) and no attendance numbers. `registeredOnly`
 * marks them, so a view can hide the percentage it has no value for.
 */
export interface RegisteredAttendanceRow {
  courseCode: string;
  courseTitle: string;
  courseType: "Theory Only" | "Lab Only" | "Embedded Theory" | "Embedded Lab";
  slotName: string;
  faculty: string;
  slotVenue: string;
  credits: string;
  classId?: string;
  totalClasses: 0;
  attendedClasses: 0;
  viewLink: [];
  registeredOnly: true;
}

const LAB_SLOT = /^L\d+$/i;

function belongsToSemester(course: AddedCourse, vtopSemesterId: string | undefined): boolean {
  if (!vtopSemesterId) return true;
  const ids = [course.classId, ...(course.classIds ?? [])].filter(Boolean) as string[];
  // A course from a paste or the offline catalogue has no class id, so nothing
  // ties it to another semester.
  if (ids.length === 0) return true;
  return ids.some((id) => id.toUpperCase().startsWith(vtopSemesterId.toUpperCase()));
}

/**
 * Turns planner courses into attendance-shaped rows.
 *
 * A planner course can hold theory and lab slots together. VTOP reports those
 * as two attendance rows, the lab one with a ` (L)` code suffix, so the course
 * is split the same way. The winter list has no venue or type column, so both
 * fall back to empty values and the type comes from the slots.
 */
/** VIT course codes: letters then digits, optional suffix ("BCSE202L", "BMAT101"). */
const REAL_COURSE_CODE = /^[A-Z]{2,6}\d{3,4}[A-Z]{0,2}$/i;

export function registeredCoursesToAttendanceRows(
  courses: AddedCourse[],
  vtopSemesterId?: string,
): RegisteredAttendanceRow[] {
  const rows: RegisteredAttendanceRow[] = [];
  for (const course of courses) {
    if (!course || typeof course !== "object") continue;
    const code = String(course.code ?? "").trim();
    const slots = (Array.isArray(course.slots) ? course.slots : [])
      .map((slot) => String(slot ?? "").trim())
      .filter(Boolean);
    if (!code || slots.length === 0) continue;
    if (!belongsToSemester(course, vtopSemesterId)) continue;
    // Owner (2026-12-20): a planner placeholder ("(T)", slot NILL, no
    // faculty, 0 credits) showed up as a real course. A registered course
    // has a real course code and at least one real slot.
    if (!REAL_COURSE_CODE.test(code)) continue;
    if (slots.every((slot) => /^NIL+$/i.test(slot))) continue;

    const theorySlots = slots.filter((slot) => !LAB_SLOT.test(slot));
    const labSlots = slots.filter((slot) => LAB_SLOT.test(slot));
    const embedded = theorySlots.length > 0 && labSlots.length > 0;
    const base = {
      courseTitle: String(course.title ?? "").trim() || code,
      faculty: String(course.faculty ?? "").trim(),
      slotVenue: String(course.venue ?? "").trim(),
      credits: String(course.credits ?? "").trim(),
      classId: course.classId,
      totalClasses: 0 as const,
      attendedClasses: 0 as const,
      viewLink: [] as [],
      registeredOnly: true as const,
    };

    if (theorySlots.length > 0) {
      rows.push({
        ...base,
        courseCode: code,
        courseType: embedded ? "Embedded Theory" : "Theory Only",
        slotName: theorySlots.join("+"),
      });
    }
    if (labSlots.length > 0) {
      rows.push({
        ...base,
        courseCode: `${code} (L)`,
        courseType: embedded ? "Embedded Lab" : "Lab Only",
        slotName: labSlots.join("+"),
      });
    }
  }
  return rows;
}

/** The courses on the planner's active timetable, or none when storage is absent or corrupt. */
export function readRegisteredCourses(): AddedCourse[] {
  try {
    const raw = safeStorage.getItem("ffcs_timetables");
    if (!raw) return [];
    const timetables = JSON.parse(raw) as TimetableState[];
    if (!Array.isArray(timetables)) return [];
    const activeId = safeStorage.getItem("ffcs_activeTimetableId");
    const active = timetables.find((t) => t?.id === activeId) ?? timetables[0];
    return Array.isArray(active?.courses) ? active.courses : [];
  } catch {
    return [];
  }
}

/**
 * The attendance rows when there are any, else the registered-course rows for
 * the app's selected semester.
 *
 * Use this only for the course list and the timetable. Attendance totals and
 * predictions must keep reading the real attendance rows.
 */
export function withRegisteredCourseFallback(
  attendance: unknown,
  registered: AddedCourse[] = readRegisteredCourses(),
  vtopSemesterId: string = finalSemesterToVtopId(getSelectedFinalSemesterId()),
): any[] {
  if (Array.isArray(attendance) && attendance.length > 0) return attendance;
  return registeredCoursesToAttendanceRows(registered, vtopSemesterId);
}
