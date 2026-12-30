/**
 * Grade marks colors (hex) for the letter grades S–F.
 *
 * One source of truth for the grade palette, so every surface that paints a
 * grade letter (badges, tiles, bars, gauge text) reads the same hexes:
 *
 *   S 90–100 Lavender   #B39EE3
 *   A 80–89 Pastel Blue #8BB3E1
 *   B 70–79 Mint Green  #9AD1AF
 *   C 60–69 Lime Yellow #C7CE69
 *   D 55–59 Golden Amber #F2C45E
 *   E 50–54 Pastel Orange #EC9D5D
 *   F 0–49 Coral Red #DA5E61
 *
 * `N` (not yet graded) and `P` are not in the palette; they keep their
 * neutral tones.
 */
export const GRADE_HEX: Record<string, string> = {
  S: "#B39EE3",
  A: "#8BB3E1",
  B: "#9AD1AF",
  C: "#C7CE69",
  D: "#F2C45E",
  E: "#EC9D5D",
  F: "#DA5E61",
};

/**
 * Static Tailwind class strings (full literals so the scanner generates them).
 * Keep in sync with GRADE_HEX above.
 */
export const GRADE_BADGE_CLASS: Record<string, string> = {
  S: "bg-[#B39EE3]/10 text-[#B39EE3] border-[#B39EE3]/20",
  A: "bg-[#8BB3E1]/10 text-[#8BB3E1] border-[#8BB3E1]/20",
  B: "bg-[#9AD1AF]/10 text-[#9AD1AF] border-[#9AD1AF]/20",
  C: "bg-[#C7CE69]/10 text-[#C7CE69] border-[#C7CE69]/20",
  D: "bg-[#F2C45E]/10 text-[#F2C45E] border-[#F2C45E]/20",
  E: "bg-[#EC9D5D]/10 text-[#EC9D5D] border-[#EC9D5D]/20",
  F: "bg-[#DA5E61]/10 text-[#DA5E61] border-[#DA5E61]/20",
};

export const GRADE_TEXT_CLASS: Record<string, string> = {
  S: "text-[#B39EE3]",
  A: "text-[#8BB3E1]",
  B: "text-[#9AD1AF]",
  C: "text-[#C7CE69]",
  D: "text-[#F2C45E]",
  E: "text-[#EC9D5D]",
  F: "text-[#DA5E61]",
};

export const GRADE_ICON_TILE_CLASS: Record<string, string> = {
  S: "bg-[#B39EE3]/10 border-[#B39EE3]/20 text-[#B39EE3]",
  A: "bg-[#8BB3E1]/10 border-[#8BB3E1]/20 text-[#8BB3E1]",
  B: "bg-[#9AD1AF]/10 border-[#9AD1AF]/20 text-[#9AD1AF]",
  C: "bg-[#C7CE69]/10 border-[#C7CE69]/20 text-[#C7CE69]",
  D: "bg-[#F2C45E]/10 border-[#F2C45E]/20 text-[#F2C45E]",
  E: "bg-[#EC9D5D]/10 border-[#EC9D5D]/20 text-[#EC9D5D]",
  F: "bg-[#DA5E61]/10 border-[#DA5E61]/20 text-[#DA5E61]",
};

export const GRADE_BAR_CLASS: Record<string, string> = {
  S: "bg-[#B39EE3]",
  A: "bg-[#8BB3E1]",
  B: "bg-[#9AD1AF]",
  C: "bg-[#C7CE69]",
  D: "bg-[#F2C45E]",
  E: "bg-[#EC9D5D]",
  F: "bg-[#DA5E61]",
};

export const GRADE_TINT_CLASS: Record<string, string> = {
  S: "bg-[#B39EE3]/15",
  A: "bg-[#8BB3E1]/15",
  B: "bg-[#9AD1AF]/15",
  C: "bg-[#C7CE69]/15",
  D: "bg-[#F2C45E]/15",
  E: "bg-[#EC9D5D]/15",
  F: "bg-[#DA5E61]/15",
};

/**
 * Grade letter -> tone key. The graded letters get their own tone keys
 * (`s`, `a`, `b`, `c`, `d`, `e`, `f`) so the `TONE_BADGE` / `TONE_TEXT` /
 * `TONE_ICON_TILE` recipe tables can paint them with the grade hexes.
 * `N` and `P` keep their neutral tones.
 */
export const GRADE_TONE: Record<string, string> = {
  S: "violet",
  A: "blue",
  B: "emerald",
  C: "amber",
  D: "amber",
  E: "amber",
  F: "red",
  N: "zinc",
  P: "violet",
};
