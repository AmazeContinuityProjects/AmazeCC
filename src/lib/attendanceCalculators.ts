/**
 * Canonical Attendance Math & Margins.
 *
 * Single source of truth for:
 * - Current attendance percentage (properly rounded)
 * - Safe bunks remaining before dropping below threshold
 * - Classes needed to recover if currently below threshold
 * - Accounting for standard 2-hour lab sessions
 */

export interface AttendanceMargin {
  /** Attended classes / sessions */
  attended: number;
  /** Total classes / sessions conducted */
  total: number;
  /** Current calculated attendance percentage, e.g. 78.5 */
  currentPct: number;
  /** Number of upcoming classes/sessions the student can safely miss */
  canMiss: number;
  /** Number of upcoming consecutive classes the student must attend to reach threshold */
  classesNeeded: number;
  /** Whether the current percentage meets or exceeds the target threshold */
  isSafe: boolean;
  /** The target percentage used (e.g. 75, 80, 85) */
  targetPct: number;
}

/** Represent a percentage as integer parts so float division cannot round a boundary wrong. */
function resolvePercentageParts(thresholdPct: number): { target: number; scale: number } {
  const numeric = Number.isFinite(thresholdPct) ? thresholdPct : 75;
  const clamped = Math.min(99, Math.max(1, numeric));
  const decimalCount = Math.min(6, String(clamped).split(".")[1]?.length ?? 0);
  const scale = 10 ** decimalCount;
  return { target: Math.round(clamped * scale), scale };
}

/**
 * Minimum additional classes needed to reach `targetPct`.
 *
 * Solves `(attended + x) / (total + x) >= targetPct / 100` with integer
 * arithmetic. In particular, 18/25 at 80% needs 10 classes, not 11:
 * 28/35 is exactly 80%.
 */
export function calculateRequiredClasses(attended: number, total: number, targetPct = 75): number {
  const safeAttended = Math.max(0, Number(attended) || 0);
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal <= 0) return 0;

  const { target, scale } = resolvePercentageParts(targetPct);
  const numerator = target * safeTotal - 100 * scale * safeAttended;
  if (numerator <= 0) return 0;

  const denominator = 100 * scale - target;
  return Math.max(0, Math.ceil(numerator / denominator));
}

/**
 * Classes that can be missed while staying at/above `targetPct`.
 *
 * Solves `attended / (total + y) >= targetPct / 100`. The result can be
 * negative when the current attendance is already below target.
 */
export function calculateMissableClasses(attended: number, total: number, targetPct = 75): number {
  const safeAttended = Math.max(0, Number(attended) || 0);
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal <= 0) return 0;

  const { target, scale } = resolvePercentageParts(targetPct);
  const numerator = 100 * scale * safeAttended - target * safeTotal;
  return Math.floor(numerator / target);
}

/**
 * Calculates attendance margin and recovery count with exact precision.
 * Handles lab sessions (where each session is typically 2 hours).
 */
export function calculateAttendanceMargin(
  attended: number,
  total: number,
  thresholdPct = 75,
  isLab = false,
): AttendanceMargin {
  const safeAttended = Math.max(0, attended || 0);
  const safeTotal = Math.max(0, total || 0);

  if (safeTotal === 0) {
    return {
      attended: 0,
      total: 0,
      currentPct: 100,
      canMiss: 0,
      classesNeeded: 0,
      isSafe: true,
      targetPct: thresholdPct,
    };
  }

  const currentPct = Math.round((safeAttended / safeTotal) * 1000) / 10;

  let canMiss = 0;
  let classesNeeded = 0;
  const isSafe = currentPct >= thresholdPct;

  if (isSafe) {
    canMiss = Math.max(0, calculateMissableClasses(safeAttended, safeTotal, thresholdPct));
    // If lab sessions are conducted in 2-hour blocks, dividing by 2 gives the number of practical sessions
    if (isLab && canMiss > 0) {
      canMiss = Math.floor(canMiss / 2);
    }
  } else {
    classesNeeded = calculateRequiredClasses(safeAttended, safeTotal, thresholdPct);
    if (isLab && classesNeeded > 0) {
      classesNeeded = Math.ceil(classesNeeded / 2);
    }
  }

  return {
    attended: safeAttended,
    total: safeTotal,
    currentPct,
    canMiss,
    classesNeeded,
    isSafe,
    targetPct: thresholdPct,
  };
}
