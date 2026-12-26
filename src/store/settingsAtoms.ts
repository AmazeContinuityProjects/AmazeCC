import { atomWithStorage } from "jotai/utils";
import { storage } from "@/lib/storage";
import config from "../../config.json";

/**
 * The newest term in `config.semesterIDs` (CH20262705 — Winter 2026-2027).
 *
 * `semesterIDs` is chronological, so "latest" is simply its last entry. This
 * used to be spelled `semesterIDs[semesterIDs.length - 2]` in five different
 * files (and silently meant Fall 2026-27, the *old* current term). One constant
 * now covers the fresh-install default and every no-term fallback, so the app
 * cannot drift between the settings blob, login, onboarding and the pickers.
 */
export const LATEST_SEMESTER_ID: string = config.semesterIDs[config.semesterIDs.length - 1];

/** The term a fresh install opens on. Same as the latest published term. */
export const DEFAULT_SEMESTER_ID: string = LATEST_SEMESTER_ID;

export type Settings = {
  decimalValues: boolean;
  CGPAHidden: boolean;
  attendancePercentageOrString: "percentage" | "str";
  currSemesterID: string;
  calendarType: "ALL" | "ALL02" | "ALL03" | "ALL05" | "ALL06" | "ALL08" | "ALL11" | "WEI";
  isDayscholarWithBus: boolean;
  targetAttendance?: number;
  showGpa?: boolean;
  showProfilePhoto?: boolean;
  /** Display size: scales text, spacing and controls (root font-size). */
  uiSize?: "compact" | "default" | "large";
  /** Set once the student flips the photo switch; until then the logo shows. */
  profilePhotoChosen?: boolean;
  blurGrades?: boolean;
  /** Blur grades, attendance, marks and fees app-wide (screen sharing, showing your phone). */
  privacyMode?: boolean;
  /** Compact the F band on the predictor grade meter so S–E get most of the scale (default: true). */
  predictorCompactFBand?: boolean;
  /** Individually chosen values to cover in Privacy mode. */
  privacyCategories?: string[];
  /** With CGPA hidden in Privacy Mode, drop the CGPA card from Home (default on). */
  privacyRemoveCgpaCard?: boolean;
  /** Comic is text grawlix; marker is the optional blackout cover. */
  privacyCoverStyle?: "comic" | "marker";
  /**
   * @deprecated Removed with the brand redesign (one look, light/dark only).
   * Kept in the type so settings and backups saved before it still parse;
   * nothing reads them.
   */
  colorPalette?: string;
  /** @deprecated See `colorPalette`. */
  customPalette?: {
    accent: string;
    background: string;
    surface: string;
  };
  /** @deprecated See `colorPalette`. The glass card look is gone. */
  cardSurfaceZinc?: boolean;
  /** Open Modules by swiping up on the mobile navigation bar. */
  swipeUpModules?: boolean;
  hideHomeSearchBar?: boolean;
  reloadAllData?: boolean;
  isSidebarCollapsed?: boolean;
  residentialStatus?: "hosteller" | "dayscholar";
  friendlyName?: string;
  syncProfileData?: boolean;
  syncAdditionalData?: boolean;
  syncExcRegistration?: boolean;
  syncCourseCompletion?: boolean;
  defaultSyncMode?: string;
  pinnedNavTabs?: string[];
  defaultAcademicsTab?: string;
  autoSyncInterval?: string;
  lowDataMode?: boolean;
  soundEnabled?: boolean;
  smartMessFilter?: boolean;
  timetablePillStyle?: "compact" | "detailed";
  /**
   * Which timetable grid to draw. "auto" means vertical under 768px (the
   * mobile heatmap) and the full horizontal grid above it.
   */
  timetableViewMode?: "auto" | "vertical" | "horizontal" | "classic";
  /**
   * How much the vertical grid puts in a cell. "compact" shows the slot only and
   * sizes the table to the viewport; "full" adds the course code and scrolls
   * sideways when seven days will not fit.
   */
  timetableCellDensity?: "full" | "compact";
  /**
   * Whether a density was ever picked by the user. Absent = pristine, which is
   * the only way `useTimetableViewMode` can tell a phone's compact default from
   * the old `"full"` default that existing installs already have persisted
   * verbatim in their settings blob. Stamped on the first pick, in-grid or here.
   */
  timetableDensityTouched?: boolean;
  interfaceChosen?: boolean;

  /** Page the app opens on: a registry id from `START_PAGES`. Absent = Home. */
  startPage?: string;
  /** Home cards the student turned off (ids in `HOME_CARDS`). */
  homeHidden?: string[];
  /** Home's week strip and the calendar start on Sunday instead of Monday. */
  weekStartsSunday?: boolean;
  /** Class times as 14:00 instead of 2:00. */
  clock24?: boolean;
  /** Turn animations off even when the device allows them. */
  reduceMotion?: boolean;

  // Push Notifications Settings & Feature Options
  pushNotificationsEnabled?: boolean;
  notifyLowAttendance?: boolean;
  notifyClassReminders?: boolean;
  /** Local alert when a sync drops a course below the target (ReminderScheduler). */
  notifyAttendanceDrop?: boolean;
  notifyExamAlerts?: boolean;
  /** One notice each morning with the day's classes and what is due. */
  notifyMorningSummary?: boolean;
  /** 6, 7 or 8. */
  morningSummaryHour?: number;
  notifyMessServing?: boolean;
  /** Lunch and dinner menus, off until asked for. */
  notifyMessMenu?: boolean;
  notifyAssignments?: boolean;
  notifyCirculars?: boolean;
  notifyHostelLeave?: boolean;
  notifyBusUpdates?: boolean;
  notifyLibraryBooks?: boolean;
  notifyMarksRelease?: boolean;
  classReminderLeadMinutes?: number;
  pushSoundEnabled?: boolean;
  pushVibrationEnabled?: boolean;
  pushQuietHoursEnabled?: boolean;
  pushQuietHoursStart?: string;
  pushQuietHoursEnd?: string;
  customVapidKey?: string;

  // Tasks & Pomodoro Settings
  tasksInlineOnHome?: boolean;
  taskPomodoroFocus?: number;
  taskPomodoroBreak?: number;
  taskPomodoroRounds?: number;
  taskDefaultReminderMinutes?: number;
};

export type settings = Settings;

export const defaultSettings: Settings = {
  decimalValues: false,
  CGPAHidden: false,
  attendancePercentageOrString: "percentage",
  currSemesterID: DEFAULT_SEMESTER_ID,
  calendarType: "ALL",
  isDayscholarWithBus: false,
  targetAttendance: 75,
  showGpa: false,
  // Logo by default (user, 2026-11-20: students dislike their VTOP photo).
  showProfilePhoto: false,
  blurGrades: false,
  privacyMode: false,
  predictorCompactFBand: true,
  privacyCategories: [],
  privacyCoverStyle: "comic",
  swipeUpModules: true,
  hideHomeSearchBar: false,
  reloadAllData: false,
  isSidebarCollapsed: false,
  residentialStatus: "hosteller",
  friendlyName: "",
  syncProfileData: true,
  syncAdditionalData: true,
  syncExcRegistration: true,
  syncCourseCompletion: true,
  defaultSyncMode: "quarterly",
  pinnedNavTabs: ["academics", "attendance"],
  defaultAcademicsTab: "overview",
  autoSyncInterval: "off",
  lowDataMode: false,
  soundEnabled: true,
  smartMessFilter: true,
  timetablePillStyle: "compact",
  timetableViewMode: "auto",
  timetableCellDensity: "full",

  // Default Push Notification Preferences
  pushNotificationsEnabled: true,
  notifyLowAttendance: true,
  notifyClassReminders: true,
  notifyExamAlerts: true,
  notifyMorningSummary: false,
  morningSummaryHour: 7,
  notifyMessServing: true,
  notifyAssignments: true,
  notifyCirculars: true,
  notifyHostelLeave: true,
  notifyBusUpdates: true,
  notifyLibraryBooks: true,
  notifyMarksRelease: true,
  classReminderLeadMinutes: 15,
  pushSoundEnabled: true,
  pushVibrationEnabled: true,
  pushQuietHoursEnabled: false,
  pushQuietHoursStart: "22:00",
  pushQuietHoursEnd: "07:00",
  customVapidKey: "",

  // Default Tasks Preferences
  tasksInlineOnHome: true,
  taskPomodoroFocus: 25,
  taskPomodoroBreak: 5,
  taskPomodoroRounds: 4,
  taskDefaultReminderMinutes: 30,
};

/**
 * Storage adapter for the settings blob. The `getItem` merge IS the migration
 * shim: a blob persisted before a field existed lacks that field and picks up
 * the default — the guarantee the old boot line
 * `setSettings({ ...defaultSettings, ...raw })` gave, now applied on every
 * read instead of only at boot. A corrupt or absent blob degrades to defaults.
 */
export const settingsStorage = {
  getItem(_key: string, initialValue: Settings): Settings {
    try {
      const raw = localStorage.getItem("settings");
      if (!raw) return initialValue;
      const saved = JSON.parse(raw);
      const merged = { ...initialValue, ...saved } as Settings;
      if (!("privacyCategories" in saved)) {
        if (saved.privacyMode) {
          merged.privacyCategories = ["cgpa"]; // user: CGPA is the thing to hide by default
        } else if (saved.CGPAHidden || saved.blurGrades) {
          merged.privacyMode = true;
          merged.privacyCategories = ["cgpa"];
        }
      }
      // The photo used to be on by default, so a saved `true` usually means
      // "never chose". Only an explicit choice keeps it.
      if (!saved.profilePhotoChosen) merged.showProfilePhoto = false;
      merged.defaultSyncMode = normalizeDefaultSyncMode(merged.defaultSyncMode) as Settings["defaultSyncMode"];
      // Legacy pickers stored "manual" for what is now "off".
      if ((merged.autoSyncInterval as string) === "manual") {
        merged.autoSyncInterval = "off" as Settings["autoSyncInterval"];
      }
      return merged;
    } catch {
      return initialValue;
    }
  },
  setItem(_key: string, value: Settings): void {
    try {
      localStorage.setItem("settings", JSON.stringify(value));
    } catch {
      /* quota / private mode: the in-memory value still takes effect */
    }
  },
  removeItem(_key: string): void {
    try {
      localStorage.removeItem("settings");
    } catch {
      /* ditto */
    }
  },
};

/**
 * Persisted settings. `atomWithStorage` writes on every `setSettings`, which
 * retires the hand-rolled `localStorage.setItem("settings", ...)` that two
 * dozen call sites used to repeat inside their updaters.
 *
 * Deliberately NOT `getOnInit`: the first render starts from
 * `defaultSettings` — what the server rendered, so no hydration mismatch —
 * and the atom picks up the stored value when its first subscriber mounts,
 * the same post-paint timing the old bootstrap effect had.
 */
export const settingsAtom = atomWithStorage<Settings>("settings", defaultSettings, settingsStorage);

/**
 * The persisted settings blob, parsed once per call. `{}` when absent or
 * corrupt. Read stored settings through this instead of re-implementing
 * `localStorage.getItem("settings")` + `JSON.parse` — a dozen components used
 * to carry their own copy of that block and they drift.
 */
/**
 * Normalize a persisted `defaultSyncMode` to a mode this build knows. Old
 * installs carry quick/balanced/full/academics/campus, which no longer exist —
 * everything maps onto the tiered system.
 */
export function normalizeDefaultSyncMode(id: unknown): string {
  const raw = String(id ?? "");
  switch (raw) {
    case "quick":
      return "daily";
    case "balanced": // was: attendance + core-ish bundle in the background
      return "monthly";
    case "academics": // attendance-leaning preset
      return "weekly";
    case "full":
    case "campus":
      return "quarterly";
    default:
      return raw || "quarterly";
  }
}

export function readSettings(): Partial<Settings> {
  const parsed = (storage.settings.get() || {}) as Partial<Settings>;
  if (typeof parsed.defaultSyncMode === "string") {
    parsed.defaultSyncMode = normalizeDefaultSyncMode(parsed.defaultSyncMode) as Settings["defaultSyncMode"];
  }
  // Legacy pickers stored "manual" for what is now "off".
  if ((parsed.autoSyncInterval as string) === "manual") {
    parsed.autoSyncInterval = "off" as Settings["autoSyncInterval"];
  }
  return parsed;
}

/**
 * The attendance percentage the user is aiming at, or `fallback` when unset.
 *
 * Mirrors the per-component copies this replaced exactly: a stored-but-falsy
 * `targetAttendance` falls through to the fallback, and a stored non-numeric
 * value stays non-numeric (`NaN >= threshold` is `false`, which is how the
 * callers have always painted it).
 */
export function getTargetAttendancePct(fallback = 75): number {
  const value = readSettings().targetAttendance;
  return value ? Number(value) : fallback;
}
