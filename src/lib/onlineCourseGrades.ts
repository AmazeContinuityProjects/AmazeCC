import { isGradedLetter } from "./gradeHistory";
import type { GradeBreakdown } from "@/types/data/allgrades";

/**
 * Released grades for online (NPTEL / SWAYAM) courses.
 *
 * NPTEL results reach VTOP as a finished grade, ahead of the semester's other
 * courses and often with no assessment rows on the marks page. Once that grade
 * is out there is nothing to predict, so the predictor shows it as published.
 *
 * VTOP labels these courses "Online Course" (`OC` in the grade history table);
 * it does not say which of them are NPTEL, so every online course is treated
 * the same way.
 */
export type ReleasedGrade = {
  letter: string;
  /** VTOP's grand total, or null when it published the letter alone. */
  total: number | null;
  credits: number | null;
  /**
   * The course is already listed in VTOP's Grade History, the table the
   * published CGPA is computed over. Projecting it onto that CGPA again would
   * count it twice.
   */
  inPublishedCgpa: boolean;
  details: GradeBreakdown[];
};

/** Where the API parks Grade History rows that no semester view listed. */
const UNPLACED_KEY = "__unmapped_effective__";

const positiveNumber = (value: unknown): number | null => {
  const n = parseFloat(String(value ?? ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const baseCourseCode = (code: unknown): string =>
  String(code ?? "")
    .replace(/\s*\([LPT]\)$/i, "")
    .trim();

const codeKey = (code: unknown): string => baseCourseCode(code).toUpperCase();

/** Timetable-only rows carry no type; theirs is the suffix of the title, "( Online Course )". */
export function isOnlineCourse(courseType: unknown, courseTitle?: unknown): boolean {
  const type = String(courseType ?? "").trim();
  if (/^oc$/i.test(type) || /online course|nptel|swayam|mooc/i.test(type)) return true;
  return /\(\s*online course\s*\)|\bnptel\b|\bswayam\b/i.test(String(courseTitle ?? ""));
}

/** "BCHY102N - Environmental Sciences ( Online Course )" -> "Environmental Sciences". */
export function cleanOnlineCourseTitle(title: string, courseCode: string): string {
  let cleaned = title.replace(/\(\s*online course\s*\)/i, "").trim();
  if (cleaned.toUpperCase().startsWith(courseCode.toUpperCase())) {
    cleaned = cleaned.slice(courseCode.length).replace(/^\s*-\s*/, "");
  }
  return cleaned.trim() || courseCode;
}

/**
 * One row of `allGradesData.grades[semesterId].grades`, as far as this file
 * reads it. VTOP sends the core fields as strings and may add the
 * effective-grade fields (`effectiveCourseType`, `distributionType`,
 * `creditsEarned`) on some deployments, so the row is loose on purpose —
 * but every field this file touches is named here instead of `any`.
 */
type GradeRow = {
  courseCode?: unknown;
  courseTitle?: unknown;
  courseType?: unknown;
  effectiveCourseType?: unknown;
  distributionType?: unknown;
  grandTotal?: unknown;
  grade?: unknown;
  creditsEarned?: unknown;
  details?: GradeBreakdown[] | null;
};

const isOnlineRow = (row: GradeRow): boolean =>
  [row.courseType, row.effectiveCourseType, row.distributionType].some((type) => isOnlineCourse(type)) ||
  isOnlineCourse(null, row.courseTitle);

/** `P` is an awarded result too. `N` and blanks mean no grade is out yet. */
const isReleased = (row: GradeRow): boolean =>
  isGradedLetter(String(row.grade ?? "")) || /^p$/i.test(String(row.grade ?? "").trim());

const isGradeRow = (value: unknown): value is GradeRow => Boolean(value) && typeof value === "object";

const releasedRows = (grades: unknown, key: string | null | undefined): GradeRow[] => {
  if (!key || !grades || typeof grades !== "object") return [];
  const entry: unknown = (grades as Record<string, unknown>)[key];
  if (!entry || typeof entry !== "object" || !("grades" in entry)) return [];
  const rows: unknown = entry.grades;
  return Array.isArray(rows) ? rows.filter((row): row is GradeRow => isGradeRow(row) && isReleased(row)) : [];
};

function toReleasedGrade(row: GradeRow): ReleasedGrade {
  const credits = String(row.creditsEarned ?? "").trim();
  return {
    letter: String(row.grade).trim().toUpperCase(),
    total: positiveNumber(row.grandTotal),
    credits: positiveNumber(credits),
    inPublishedCgpa: credits !== "",
    details: Array.isArray(row.details) ? row.details : [],
  };
}

/**
 * The released grade for one course, or null when it is not an online course
 * or VTOP has not published it. `grades` is `allGradesData.grades`.
 */
export function findReleasedOnlineGrade(
  grades: unknown,
  semesterId: string | null | undefined,
  course: { courseCode: string; courseType?: string | null; courseTitle?: string | null },
): ReleasedGrade | null {
  const key = codeKey(course.courseCode);
  if (!key) return null;
  const online = isOnlineCourse(course.courseType, course.courseTitle);
  const matches = (row: GradeRow) => codeKey(row.courseCode) === key && (online || isOnlineRow(row));

  const row = releasedRows(grades, semesterId).find(matches) ?? releasedRows(grades, UNPLACED_KEY).find(matches);
  return row ? toReleasedGrade(row) : null;
}

/** Every online course VTOP has graded in one semester. */
export function releasedOnlineCourses(
  grades: unknown,
  semesterId: string | null | undefined,
): Array<{ courseCode: string; courseTitle: string; released: ReleasedGrade }> {
  return releasedRows(grades, semesterId)
    .filter((row) => isOnlineRow(row) && baseCourseCode(row.courseCode))
    .map((row) => {
      const courseCode = baseCourseCode(row.courseCode);
      return {
        courseCode,
        courseTitle: cleanOnlineCourseTitle(String(row.courseTitle ?? ""), courseCode),
        released: toReleasedGrade(row),
      };
    });
}
