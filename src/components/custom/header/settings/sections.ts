/**
 * Settings: the section list, drill-down titles and small helpers, split out
 * of ProfilePage.tsx (2026-11-20) so the page file holds only the screen.
 * ProfilePage re-exports SECTIONS / SectionId / SectionConfig for older
 * imports.
 */
import { Bell, Database, EyeOff, GraduationCap, Grid, Key, Palette, RefreshCcw, Sliders, User } from "lucide-react";

export type SectionId =
  | "profile"
  | "credentials"
  | "preferences"
  | "design-ux"
  | "home-privacy"
  | "academic"
  | "sync"
  | "sync-modes"
  | "sync-skip"
  | "navigation"
  | "notifications"
  | "advanced"
  | "about";

export interface SectionConfig {
  id: SectionId;
  /** Hub heading the row is listed under. */
  group?: "Account" | "App" | "Study" | "Data";
  label: string;
  subtitle: string;
  /** Extra words the search finds this page by. */
  words: string;
  icon: any;
  iconBg: string;
  iconColor: string;
}

/**
 * The settings screens: the category hub, then one per section.
 *
 * Module scope so the array is referentially stable — `useSubpageStack` keeps
 * `screens` in a `useMemo`, and a list rebuilt on every render would make the
 * stack's identity churn with it.
 */
export type SettingsScreen = "hub" | SectionId | "storage";

/**
 * Screens that are a drill-down inside a section rather than a section of their
 * own. They are in the back-stack — so `back()` from one lands on the section
 * it was opened from — but they are not in `SECTIONS`, so the hub does not list
 * them as categories. `storage` is the only one so far; it used to be a
 * full-screen overlay with its own header and close button, which meant a
 * second copy of the chrome and a back stack of exactly one entry.
 */
export const DRILLDOWNS: Record<Exclude<SettingsScreen, "hub" | SectionId>, { label: string; subtitle: string }> = {
  storage: {
    label: "Saved data",
    subtitle: "Everything AmazeCC keeps in this browser",
  },
};

export const SECTIONS: SectionConfig[] = [
  {
    id: "profile",
    label: "Your profile",
    subtitle: "Details, proctor, records",
    words: "name address phone photo branch",
    group: "Account",
    icon: User,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "credentials",
    label: "Logins & security",
    subtitle: "Passwords, app lock",
    words: "vtop moodle lms password private sign-in fingerprint sign out",
    group: "Account",
    icon: Key,
    iconBg: "bg-warning-surface",
    iconColor: "text-warning-foreground",
  },
  {
    id: "preferences",
    label: "Appearance",
    subtitle: "Theme, size, decimals, calm colors",
    words: "dark light black text numbers percent new look calm colors unicc monochrome icons",
    group: "App",
    icon: Palette,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "design-ux",
    label: "Design & UX",
    subtitle: "Design system, component variants, and per-feature UI choices",
    words: "engine shell classic anas unicc neobrutalism minimalist layout",
    group: "App",
    icon: Sliders,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "home-privacy",
    label: "Home & privacy",
    subtitle: "Classes, CGPA, photo",
    words: "gpa hide cover compact detailed privacy mode",
    group: "App",
    icon: EyeOff,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "navigation",
    label: "Bottom bar",
    subtitle: "Your shortcuts",
    words: "pins swipe up more navigation",
    group: "App",
    icon: Grid,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "notifications",
    label: "Notifications",
    subtitle: "Classes, exams, marks",
    words: "reminders alerts sound quiet hours morning summary mess menu install app",
    group: "App",
    icon: Bell,
    iconBg: "bg-warning-surface",
    iconColor: "text-warning-foreground",
  },
  {
    id: "academic",
    label: "Semester & campus",
    subtitle: "Goal, calendar, hostel",
    words: "term attendance goal day scholar bus mess menu",
    group: "Study",
    icon: GraduationCap,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "sync",
    label: "Sync options",
    subtitle: "What it gets, and when",
    words: "automatic background refresh log mode",
    icon: RefreshCcw,
    iconBg: "bg-success-surface",
    iconColor: "text-success-foreground",
  },
  {
    id: "sync-modes",
    label: "Your own syncs",
    subtitle: "Make your own",
    words: "custom",
    icon: Sliders,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "sync-skip",
    label: "Leave things out",
    subtitle: "Skip what you never use",
    words: "custom",
    icon: Sliders,
    iconBg: "bg-secondary",
    iconColor: "text-secondary-foreground",
  },
  {
    id: "advanced",
    label: "Sync & data",
    subtitle: "Sync, backup, server",
    words: "reload my data clear everything storage restore reset",
    group: "Data",
    icon: Database,
    iconBg: "bg-success-surface",
    iconColor: "text-success-foreground",
  },
  {
    id: "about",
    label: "About & community",
    subtitle: "Version, credits, links",
    words: "version github privacy terms",
    group: "Data",
    icon: Database,
    iconBg: "bg-success-surface",
    iconColor: "text-success-foreground",
  },
];

/**
 * `"ALL0225-26"` -> `"Fall 25-26"`.
 *
 * The semester picker and the Academic row on the settings hub both need
 * this, and they must not be allowed to disagree about what "Fall" means.
 * The id carries the term in its last two digits and the year in the middle, so
 * a raw id is not a label a human can read at a glance.
 */
export function semesterLabel(id?: string): string {
  if (!id) return "—";
  const term = id.endsWith("01") ? "Fall" : id.endsWith("05") ? "Winter" : id.endsWith("07") ? "Summer" : "Term";
  return `${term} ${id.slice(4, -4)}-${id.slice(6, -2)}`;
}
