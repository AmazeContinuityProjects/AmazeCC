import type { attendanceRes } from "@/types/data/attendance";

/**
 * The predictor's own copy of one semester's VTOP data.
 *
 * The main app's `marks` / `attendance` keys always describe the student's
 * *currently selected* semester, and the sync engine persists into exactly
 * those keys. The predictor is pinned to one semester (Fall 2026-27), so it
 * reads and writes this separate namespace instead: syncing Fall marks here
 * can never overwrite a Winter session's data, and switching semesters in the
 * app never changes what the predictor shows.
 */
const PREFIX = "amazecc_predictor_data_v1";

export interface StoredMarks {
  courses?: Array<Record<string, unknown>>;
  cgpa?: unknown;
}

const keyFor = (kind: "marks" | "attendance", semesterId: string): string => `${PREFIX}_${kind}_${semesterId}`;

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded / storage blocked */
  }
}

export const predictorData = {
  marks: {
    get: (semesterId: string) => readJson<StoredMarks>(keyFor("marks", semesterId)),
    set: (semesterId: string, value: StoredMarks) => writeJson(keyFor("marks", semesterId), value),
  },
  attendance: {
    get: (semesterId: string) => readJson<attendanceRes>(keyFor("attendance", semesterId)),
    set: (semesterId: string, value: attendanceRes) => writeJson(keyFor("attendance", semesterId), value),
  },
  /** True once either half of the semester's data exists. */
  has: (semesterId: string): boolean => {
    const marks = predictorData.marks.get(semesterId);
    const attendance = predictorData.attendance.get(semesterId);
    return (marks?.courses?.length ?? 0) > 0 || (attendance?.attendance?.length ?? 0) > 0;
  },
  /** Every key this namespace owns, for a cross-tab `storage` listener. */
  owns: (key: string | null): boolean => key === null || key.startsWith(PREFIX),
  clear: (semesterId: string): void => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(keyFor("marks", semesterId));
      window.localStorage.removeItem(keyFor("attendance", semesterId));
    } catch {
      /* storage blocked */
    }
  },
} as const;
