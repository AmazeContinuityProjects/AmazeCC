export const APP_THEMES = ["light", "dark", "midnight"] as const;

export type AppThemeId = (typeof APP_THEMES)[number];

export function isMidnightTheme(theme?: string | null): boolean {
  return theme === "midnight";
}

export function isDarkTheme(theme?: string | null): boolean {
  return theme === "dark" || theme === "midnight";
}

export function themeDisplayLabel(theme?: string | null, resolvedTheme?: string | null): string {
  if (theme === "system") return "System";
  if (isMidnightTheme(theme)) return "Midnight";
  const active = theme ?? resolvedTheme;
  if (active === "dark") return "Dark";
  if (active === "midnight") return "Midnight";
  return "Light";
}
