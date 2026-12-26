/**
 * One colour per VIT grade, shared by every screen that shows a grade
 * (grades sheet, curriculum, course details, ladders, history bars).
 *
 * Hierarchical, best to worst (team review 2026-12-20): S purple, A blue,
 * B green, C yellow-green, D yellow, E light orange, F red. Red is kept for F only,
 * so a failing grade is what the eye finds first. Ink text on every fill, so
 * it reads the same in light and dark.
 */
export const GRADE_FILL: Record<string, string> = {
  S: "bg-grade-s",
  A: "bg-grade-a",
  B: "bg-mint",
  C: "bg-grade-c",
  D: "bg-ochre",
  E: "bg-grade-e",
  F: "bg-coral",
  P: "bg-sage",
  N: "bg-border-muted",
};

/** A light wash of the same colour, for band backgrounds. */
export const GRADE_WASH: Record<string, string> = {
  S: "bg-grade-s/25",
  A: "bg-grade-a/25",
  B: "bg-mint/25",
  C: "bg-grade-c/25",
  D: "bg-ochre/25",
  E: "bg-grade-e/25",
  F: "bg-coral/25",
  P: "bg-sage/25",
  N: "bg-surface-secondary",
};

export function gradeTone(grade?: string): string {
  const fill = GRADE_FILL[(grade || "").trim().toUpperCase()];
  return fill && fill !== GRADE_FILL.N ? `${fill} text-obsidian` : "bg-surface-secondary text-text-primary";
}
