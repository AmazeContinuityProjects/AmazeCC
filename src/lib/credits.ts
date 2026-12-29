/** A credit figure from VTOP, or 0 when it is missing or not a number. */
const creditsOf = (half: { credits?: string | number | null } | null | undefined): number => {
  const n = Number(half?.credits);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * What a whole course is worth. VTOP lists a theory-and-lab course as two
 * rows, each with its own credits, so the halves add up: the course list
 * showed the theory half alone (a 4-credit course as 2 or 3).
 * The course's own figure is used when neither half has one (past grades).
 */
export function courseCredits(
  course:
    | {
        theory?: { credits?: string | number | null } | null;
        lab?: { credits?: string | number | null } | null;
        credits?: string | number | null;
      }
    | null
    | undefined,
): number {
  return creditsOf(course?.theory) + creditsOf(course?.lab) || creditsOf(course);
}
