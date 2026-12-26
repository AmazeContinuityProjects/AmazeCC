/**
 * Where a score sits in the class (backlog #36, "rank"). The API shares only
 * the class mean, σ and count, never other students' marks, so this is an
 * estimate from a normal curve, rounded to 5% and worded as one.
 */
function erf(x: number): number {
  // Abramowitz & Stegun 7.1.26, |error| < 1.5e-7.
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** Share of the class below `score` (0–100), or null without usable stats. */
export function percentBelow(score: number, mean: number, sd: number): number | null {
  if (![score, mean, sd].every(Number.isFinite) || sd <= 0) return null;
  return 50 * (1 + erf((score - mean) / (sd * Math.SQRT2)));
}

/** "About top 15%" / "Around the class average" / "About bottom 20%". */
export function classPositionLabel(score: number, mean: number, sd: number): string | null {
  const below = percentBelow(score, mean, sd);
  if (below === null) return null;
  const round5 = (n: number) => Math.min(95, Math.max(5, Math.round(n / 5) * 5));
  if (below >= 60) return `About top ${round5(100 - below)}% of the class`;
  if (below <= 40) return `About bottom ${round5(below)}% of the class`;
  return "Around the class average";
}
