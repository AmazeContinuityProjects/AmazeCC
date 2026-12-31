import { isRelativeGrading, type ClassStats } from "./gradeBoundaries";
import type { ComponentStats, CoursePredictionResult } from "./marksPredictor";

export type ConfidenceLevel = "low" | "medium" | "high";
export interface PredictionConfidence {
  level: ConfidenceLevel;
  /** The one thing holding it back, or what it rests on. */
  reason: string;
}

/** How far the current score must be from the nearest cut-off for each level.
 *  Most grades are 10 wide, so 5 is as far as a score can be from both ends. */
const MEDIUM_GAP = 1;
const HIGH_GAP = 3;
/** A full class. VTOP does not give the real size, so the text says "about". */
export const CLASS_SIZE = 65;
/** The share of a full class that has to be in the app for each level. */
const MEDIUM_SHARE = 0.25;
const HIGH_SHARE = 0.5;
const RANK: Record<ConfidenceLevel, number> = { low: 0, medium: 1, high: 2 };

type Prediction = Pick<
  CoursePredictionResult,
  "optimalGrade" | "pacePct" | "boundaries" | "isCurved" | "passIssues" | "theoryStats" | "labStats" | "projectStats"
>;

/** Marks out of 100 that VTOP has published. What-if marks do not count. */
export function publishedMarks(parts: (ComponentStats | null)[]): number {
  let weight = 0;
  let credits = 0;
  for (const part of parts) {
    if (!part || part.assessments.length === 0) continue;
    const share = part.credits > 0 ? part.credits : 1;
    const known = part.assessments
      .filter((a) => a.scoredMark !== null && !a.isSimulated)
      .reduce((sum, a) => sum + a.weightagePercent, 0);
    weight += Math.min(100, known) * share;
    credits += share;
  }
  return credits > 0 ? Math.round(weight / credits) : 0;
}

/**
 * How far to trust the predicted grade, as a level and its reason.
 *
 * Not a percentage: predictions have never been checked against final grades,
 * so a number would claim an accuracy nobody measured. The level is the lowest
 * of three things we do know: how much of the class the curve rests on, how
 * many marks are in, and how close the total is to a cut-off.
 */
export function predictionConfidence(
  prediction: Prediction,
  classStats: ClassStats | null,
  courseType: string,
): PredictionConfidence | null {
  if (!prediction.optimalGrade) return null;
  const decided = prediction.passIssues.some((issue) => issue.certain);
  if (decided) return { level: "high", reason: "A pass rule already decides this." };

  const limits: PredictionConfidence[] = [];

  if (isRelativeGrading(null, courseType)) {
    if (!prediction.isCurved || !classStats) {
      limits.push({ level: "low", reason: "Too few classmates have joined to see the curve." });
    } else if (classStats.manual) {
      limits.push({ level: "medium", reason: "It uses the class average you typed." });
    } else {
      const share = classStats.count / CLASS_SIZE;
      limits.push({
        level: share >= HIGH_SHARE ? "high" : share >= MEDIUM_SHARE ? "medium" : "low",
        reason:
          share < 1
            ? `${classStats.count} of about ${CLASS_SIZE} classmates have joined.`
            : `${classStats.count} classmates have joined.`,
      });
    }
  }

  const marks = publishedMarks([prediction.theoryStats, prediction.labStats, prediction.projectStats]);

  // With every mark in and fixed cut-offs, nothing can move across one.
  if (marks < 100 || prediction.isCurved) {
    const nearest = prediction.boundaries
      .filter((b) => b.limit > 0)
      .map((b) => ({ grade: b.grade, gap: prediction.pacePct - b.limit }))
      .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))[0];
    if (nearest) {
      const gap = Math.abs(nearest.gap);
      limits.push({
        level: gap >= HIGH_GAP ? "high" : gap >= MEDIUM_GAP ? "medium" : "low",
        reason:
          gap < 0.05
            ? `Your score is right on the ${nearest.grade} cut-off.`
            : `Your score is ${Number(gap.toFixed(1))} ${nearest.gap > 0 ? "above" : "below"} the ${nearest.grade} cut-off.`,
      });
    }
  }

  limits.push({
    level: marks >= 80 ? "high" : marks >= 45 ? "medium" : "low",
    reason: marks > 0 ? `${marks} of 100 marks are in.` : "No marks are in yet.",
  });

  // The first of the lowest, so the class and the cut-off are named before the marks.
  return limits.reduce((lowest, next) => (RANK[next.level] < RANK[lowest.level] ? next : lowest));
}
