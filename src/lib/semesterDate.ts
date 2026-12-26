import { inferSemesterFromMonthYear } from "@/lib/scanner/examClassifier";

const TERM_CODES = { Fall: "01", Winter: "05", Summer: "07" } as const;

/** Return the configured VTOP semester code that matches a calendar date. */
export function semesterIdForDate(date: Date): string | null {
  if (!Number.isFinite(date.getTime())) return null;

  const { academicYear, term } = inferSemesterFromMonthYear(date.getMonth() + 1, date.getFullYear());
  const match = /^(\d{4})-(\d{2})$/.exec(academicYear);
  if (!match) return null;

  return `CH${match[1]}${match[2]}${TERM_CODES[term]}`;
}
