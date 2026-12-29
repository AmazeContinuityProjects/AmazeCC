/**
 * Pure helpers that translate registered UX pattern ids (and legacy feature
 * values) into the concrete values components render with.
 */

export type NavPatternStyle = "rounded" | "modern";

/**
 * Normalize a resolved sidebar UX pattern value to its concrete style.
 * Accepts both registered ids (`sidebar.*`) and legacy feature values
 * (`rounded` / `modern`), falling back when the value is unknown/absent.
 */
export function normalizeSidebarPattern(value: string | undefined, fallback: NavPatternStyle): NavPatternStyle {
  if (value === "sidebar.modern" || value === "modern") return "modern";
  if (value === "sidebar.rounded" || value === "rounded") return "rounded";
  return fallback;
}

/**
 * Normalize a resolved mobile-nav UX pattern value to its concrete style.
 * Accepts both registered ids (`mobile-nav.*`) and legacy values
 * (`rounded` / `modern`), falling back when the value is unknown/absent.
 */
export function normalizeMobileNavPattern(value: string | undefined, fallback: NavPatternStyle): NavPatternStyle {
  if (value === "mobile-nav.modern" || value === "modern") return "modern";
  if (value === "mobile-nav.rounded" || value === "rounded") return "rounded";
  return fallback;
}

/** Compact dialog styling only activates for the registered `dialog.compact` pattern. */
export function isCompactDialogPattern(value: string | undefined): boolean {
  return value === "dialog.compact";
}

/** Compact feedback styling only activates for the registered `feedback.compact` pattern. */
export function isCompactFeedbackPattern(value: string | undefined): boolean {
  return value === "feedback.compact";
}

/** Content padding for the feedback sheet; default matches the historical `p-4 sm:p-5`. */
export function feedbackContainerPaddingClass(compact: boolean): string {
  return compact ? "p-3 sm:p-4" : "p-4 sm:p-5";
}
