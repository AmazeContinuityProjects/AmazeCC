/**
 * Lets a grades sync skip mark details this device already holds.
 *
 * The API reads every semester's grade list on each sync, then makes one more
 * VTOP request per course for its mark breakdown. Breakdowns of finished
 * courses almost never change, so we send the grade and total we have for each
 * course. The API marks the ones that still match as `unchanged` and leaves
 * their details out, and we put the saved ones back.
 *
 * Servers that do not know about this ignore the field and send everything.
 */

interface Course {
  courseId?: string | null;
  courseCode?: string;
  courseType?: string;
  grade?: string;
  grandTotal?: string;
  details?: unknown;
  range?: unknown;
  unchanged?: boolean;
}

type Semesters = Record<string, { grades?: Course[] } | null>;

/** What `storage.allGrades` holds. `owner` is the VTOP username it was fetched for. */
export interface SavedGrades {
  owner?: string;
  grades?: Semesters;
}

export type KnownGrades = Record<string, Record<string, string>>;

export const gradesOwner = (username: unknown): string =>
  typeof username === "string" ? username.trim().toUpperCase() : "";

const hasDetails = (course: Course) => Array.isArray(course.details) && course.details.length > 0;

/** Saved semesters, but only when they belong to `owner`: a phone can be shared. */
function ownSemesters(saved: SavedGrades | null | undefined, owner: string): Semesters {
  return owner && saved?.owner === owner && saved.grades ? saved.grades : {};
}

export function knownGrades(saved: SavedGrades | null | undefined, owner: string): KnownGrades {
  const known: KnownGrades = {};
  for (const [semId, semester] of Object.entries(ownSemesters(saved, owner))) {
    for (const course of semester?.grades ?? []) {
      if (!course.courseId || !hasDetails(course)) continue;
      (known[semId] ??= {})[course.courseId] = `${course.grade}|${course.grandTotal}`;
    }
  }
  return known;
}

/** The response with saved details put back on every course marked `unchanged`. */
export function restoreUnchanged<T>(response: T, saved: SavedGrades | null | undefined, owner: string): T {
  const semesters = (response as { semesters?: Semesters } | null)?.semesters;
  if (!semesters) return response;
  const own = ownSemesters(saved, owner);

  const restored: Semesters = {};
  for (const [semId, semester] of Object.entries(semesters)) {
    if (!semester?.grades) {
      restored[semId] = semester;
      continue;
    }
    const grades = semester.grades.map((course) => {
      if (!course.unchanged) return course;
      const { unchanged: _unchanged, ...fresh } = course;
      const old = own[semId]?.grades?.find(
        (c) =>
          c.courseId === course.courseId &&
          c.courseCode === course.courseCode &&
          c.courseType === course.courseType &&
          hasDetails(c),
      );
      return { ...fresh, details: old?.details ?? null, ...(old?.range ? { range: old.range } : {}) };
    });
    restored[semId] = { ...semester, grades };
  }
  return { ...response, semesters: restored };
}
