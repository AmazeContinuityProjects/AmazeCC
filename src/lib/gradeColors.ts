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
 * Grade letter -> tone key. The graded letters get their own tone keys
 * (`s`, `a`, `b`, `c`, `d`, `e`, `f`) so the `TONE_BADGE` / `TONE_TEXT` /
 * `TONE_ICON_TILE` recipe tables can paint them with the grade hexes.
 * `N` and `P` keep their neutral tones.
 */
export const GRADE_TONE: Record<string, string> = {
  S: "s",
  A: "a",
  B: "b",
  C: "c",
  D: "d",
  E: "e",
  F: "f",
  N: "zinc",
  P: "violet",
};
