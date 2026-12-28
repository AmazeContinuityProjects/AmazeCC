/**
 * Settings: the section list, drill-down titles and small helpers, split out
 * of ProfilePage.tsx so the page file holds only the screen.
 * ProfilePage re-exports SECTIONS / SectionId / SectionConfig for older
 * imports.
 */
import { EyeOff, GraduationCap, Grid, Info, Key, Palette, RefreshCcw, Shield, Sliders, User } from "lucide-react";

export type SectionId =
  | "profile"
  | "credentials"
  | "preferences"
  | "design-ux"
  | "home-privacy"
  | "academic"
  | "sync"
  | "sync-modes"
  | "navigation"
  | "advanced"
  | "about";

export interface SectionConfig {
  id: SectionId;
  /** Hub heading the row is listed under. */
  group?: "Account" | "App" | "Study" | "Data";
  label: string;
  subtitle: string;
  icon: any;
  iconBg: string;
  iconColor: string;
}

/**
 * Category icons identify a destination, never a status. Every row uses the
 * same neutral well and the single accent; green / amber / red stay reserved
 * for attendance and sync state elsewhere on this page.
 */
const SECTION_ICON_BG = "bg-zinc-500/10 border-zinc-500/20";
const SECTION_ICON_COLOR = "text-info";

/**
 * The settings screens: the category hub, then one per section.
 *
 * Module scope so the array is referentially stable - `useSubpageStack` keeps
 * `screens` in a `useMemo`, and a list rebuilt on every render would make the
 * stack's identity churn with it.
 */
export type SettingsScreen = "hub" | SectionId | "storage";

/**
 * Screens that are a drill-down inside a section rather than a section of their
 * own. They are in the back-stack - so `back()` from one lands on the section it
 * was opened from - but not in the hub list.
 */
export const DRILLDOWNS: Record<Exclude<SettingsScreen, "hub" | SectionId>, { label: string; subtitle: string }> = {
  storage: {
    label: "Local Storage",
    subtitle: "Every key this browser is holding for the app",
  },
};

export const SECTIONS: SectionConfig[] = [
  {
    id: "profile",
    label: "Your profile",
    subtitle: "Your details from VTOP: personal info, proctor, records",
    group: "Account",
    icon: User,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "credentials",
    label: "VTOP login",
    subtitle: "Your VTOP and Moodle logins, change password",
    group: "Account",
    icon: Key,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "preferences",
    label: "Appearance",
    subtitle: "Theme, sounds, number format, timetable look",
    group: "App",
    icon: Palette,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "design-ux",
    label: "Design & UX",
    subtitle: "Design system, component variants, and per-feature UI choices",
    group: "App",
    icon: Sliders,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "home-privacy",
    label: "Home & privacy",
    subtitle: "What Home shows, privacy mode, hiding your CGPA, photo",
    group: "App",
    icon: EyeOff,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "academic",
    label: "Semester & campus",
    subtitle: "Semester, attendance goal, hostel or day scholar, focus timer",
    group: "Study",
    icon: GraduationCap,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "sync",
    label: "Sync",
    subtitle: "When and what AmazeCC pulls from VTOP, data saver",
    group: "Data",
    icon: RefreshCcw,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "sync-modes",
    label: "Sync Modes",
    subtitle: "Quick, balanced and full sweeps plus your own custom modes",
    icon: Sliders,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "navigation",
    label: "Bottom bar & notifications",
    subtitle: "Bottom bar shortcuts, reminders, install the app",
    group: "App",
    icon: Grid,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "advanced",
    label: "Advanced",
    subtitle: "Server, backup and restore, data on this device",
    group: "Data",
    icon: Shield,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
  {
    id: "about",
    label: "About",
    subtitle: "What's new, the team, campus links",
    group: "Data",
    icon: Info,
    iconBg: SECTION_ICON_BG,
    iconColor: SECTION_ICON_COLOR,
  },
];

/**
 * `"ALL0225-26"` -> `"FALLSEM 25-26"`.
 *
 * The semester picker and the Academic row on the hub both need this, and they
 * must not disagree about what "FALLSEM" means.
 */
export function semesterLabel(id?: string): string {
  if (!id) return "—";
  const term = id.endsWith("01")
    ? "FALLSEM"
    : id.endsWith("05")
      ? "WINTERSEM"
      : id.endsWith("07")
        ? "SUMMERSEM"
        : "TERM";
  return `${term} ${id.slice(4, -4)}-${id.slice(6, -2)}`;
}
