/** Shorten familiar course terms for compact Home cards without changing data. */
export function courseDisplayName(title: string | null | undefined): string {
  return String(title ?? "")
    .trim()
    .replace(/\bArtificial Intelligence\s+and\s+Machine Learning\b/gi, "AI & ML")
    .replace(/\bDiscrete Mathematics\s+and\s+Linear Algebra\b/gi, "Discrete Math & Linear Algebra")
    .replace(/\bDiscrete Mathematics\b/gi, "Discrete Math")
    .replace(/\bArchitecture\b/gi, "Arch.");
}
