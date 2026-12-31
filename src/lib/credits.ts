/**
 * Credits earned towards the degree, as every screen shows it: graded
 * credits plus the non-graded requirement (VTOP reports them separately).
 * Home used graded only while the sidebar, grades modal and curriculum
 * added both, so the demo showed 42.5 on Home and 47.5 in the sidebar.
 * Returns null when nothing is known.
 */
export function totalCreditsEarned(
  cgpa: { creditsEarned?: string | number | null; nonGradedRequirement?: string | number | null } | null | undefined,
): number | null {
  if (!cgpa || cgpa.creditsEarned === undefined || cgpa.creditsEarned === null || cgpa.creditsEarned === "")
    return null;
  const graded = Number(cgpa.creditsEarned);
  if (!Number.isFinite(graded)) return null;
  const nonGraded = Number(cgpa.nonGradedRequirement ?? 0);
  return graded + (Number.isFinite(nonGraded) ? nonGraded : 0);
}

/** A credit figure from VTOP, or 0 when it is missing or not a number. */
const creditsOf = (half: { credits?: string | number | null } | null | undefined): number => {
  const n = Number(half?.credits);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

type CreditRow = {
  courseCode?: string;
  classId?: string;
  slotName?: string;
  credits?: string | number | null;
};

const baseCode = (code: unknown) =>
  String(code ?? "")
    .replace(/\s*\([LPTJ]\)$/i, "")
    .trim()
    .toUpperCase();

/**
 * What a whole course is worth. VTOP lists each part of a course (theory, lab,
 * project) as its own row with its own credits, the C of that row's "L T P J
 * C", so the parts add up.
 *
 * `rows` are those rows. Grouped courses keep only a theory and a lab half, and
 * a project row lands on top of the theory one, so the halves are used only
 * when no row is known; the course's own figure comes last (past grades).
 */
export function courseCredits(
  course:
    | {
        courseCode?: string;
        theory?: { credits?: string | number | null } | null;
        lab?: { credits?: string | number | null } | null;
        credits?: string | number | null;
      }
    | null
    | undefined,
  rows?: readonly CreditRow[] | null,
): number {
  const code = baseCode(course?.courseCode);
  const parts = new Map<string, number>();
  if (code && Array.isArray(rows)) {
    for (const row of rows) {
      if (baseCode(row?.courseCode) !== code) continue;
      parts.set(row.classId || `${row.courseCode}|${row.slotName ?? ""}`, creditsOf(row));
    }
  }
  const total = [...parts.values()].reduce((sum, n) => sum + n, 0);
  return total || creditsOf(course?.theory) + creditsOf(course?.lab) || creditsOf(course);
}

const titleKey = (title: unknown) =>
  String(title ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/**
 * What a finished semester was worth, or null when any course's credits are
 * unknown: a total that quietly leaves one out would be wrong.
 *
 * VTOP's semester grades carry no credits. They come from the semester's saved
 * class rows, else from the degree-wide grade list, which names a course only by
 * its title.
 */
export function semesterCredits(
  courses: readonly { courseCode?: string; courseTitle?: string; credits?: string | number | null }[],
  savedRows: readonly CreditRow[] | null | undefined,
  gradeList: readonly { basketTitle?: string; creditsEarned?: string }[],
): number | null {
  if (courses.length === 0) return null;
  // Every row with real credits: a pass/fail course (grade P) counts here, though
  // not towards a GPA. The table's repeated headings have no number and drop out.
  const listed = new Map<string, number[]>();
  for (const row of gradeList) {
    const credits = creditsOf({ credits: row?.creditsEarned });
    const title = titleKey(row?.basketTitle);
    if (credits && title) listed.set(title, [...(listed.get(title) ?? []), credits]);
  }
  const fromList = (title: string): number => {
    const found = listed.get(title) ?? [];
    if (found.length === 0) return 0;
    if (found.every((n) => n === found[0])) return found[0];
    // Different courses under one title: only safe when this semester has them all.
    const here = courses.filter((c) => titleKey(c.courseTitle) === title).length;
    return here === found.length ? found.reduce((sum, n) => sum + n, 0) / here : 0;
  };

  let total = 0;
  for (const course of courses) {
    const credits = courseCredits(course, savedRows) || fromList(titleKey(course.courseTitle));
    if (!credits) return null;
    total += credits;
  }
  return total;
}
