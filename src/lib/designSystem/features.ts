import type { DesignSystemId } from "./types";

export type FeatureDecision = {
  enabled: boolean;
  /** Optional UX variant for the feature (e.g. sidebar style). */
  variant?: string;
};

export type FeatureDecisionMap = Record<string, FeatureDecision>;

export type FeatureDecisionsByDesignSystem = Partial<Record<DesignSystemId, FeatureDecisionMap>>;

export const FEATURE_DECISIONS_STORAGE_KEY = "designSystem.featureDecisions";

export interface FeatureVariantOption {
  value: string;
  label: string;
}

export interface FeatureDef {
  id: string;
  label: string;
  description: string;
  /** Whether this feature is an extra (redesign-origin) that must be available in both design systems. */
  extra: boolean;
  defaultEnabled: boolean;
  /** Optional UX variants (component-level choices). When present, UI can switch variant. */
  variants?: FeatureVariantOption[];
  defaultVariant?: string;
}

/** Known features (screen features + redesign-only extras). Extras are available in both design systems. */
export const KNOWN_FEATURES: FeatureDef[] = [
  {
    id: "upcoming-classes",
    label: "Upcoming classes",
    description: "Show upcoming classes on home.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "attendance-summary",
    label: "Attendance summary",
    description: "Show attendance summary on home.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "tasks",
    label: "Tasks",
    description: "Task list / reminders (redesign extra, available in both designs).",
    extra: true,
    defaultEnabled: true,
  },
  {
    id: "quick-actions",
    label: "Quick actions",
    description: "Quick action shortcuts on home.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "course-list",
    label: "Course list",
    description: "Attendance course list.",
    extra: false,
    defaultEnabled: true,
  },
  { id: "calendar", label: "Calendar", description: "Attendance calendar view.", extra: false, defaultEnabled: true },
  { id: "od-tracker", label: "OD tracker", description: "On-duty tracker.", extra: false, defaultEnabled: true },
  { id: "day-detail", label: "Day detail", description: "Day detail view.", extra: false, defaultEnabled: true },
  { id: "marks", label: "Marks", description: "Marks view.", extra: false, defaultEnabled: true },
  { id: "gpa", label: "GPA", description: "GPA calculator/view.", extra: false, defaultEnabled: true },
  {
    id: "exam-schedule",
    label: "Exam schedule",
    description: "Exam schedule view.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "grade-calculator",
    label: "Grade calculator",
    description: "Grade calculator.",
    extra: false,
    defaultEnabled: true,
  },
  { id: "appearance", label: "Appearance", description: "Appearance settings.", extra: false, defaultEnabled: true },
  {
    id: "design-system",
    label: "App experience selector",
    description: "Choose the Classic, Anas Neobrutalism, or UniCC Minimalist/Nostalgic shell.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "sidebar-style",
    label: "Sidebar / navigation style",
    description: "Switch navigation UX variant (rounded branded or modern flat).",
    extra: false,
    defaultEnabled: true,
    variants: [
      { value: "rounded", label: "Rounded (branded)" },
      { value: "modern", label: "Modern (flat)" },
    ],
    defaultVariant: "rounded",
  },
  { id: "sync", label: "Sync", description: "Sync settings.", extra: false, defaultEnabled: true },
  { id: "account", label: "Account", description: "Account settings.", extra: false, defaultEnabled: true },
  { id: "data-export", label: "Data export", description: "Data export settings.", extra: false, defaultEnabled: true },
  { id: "mess-menu", label: "Mess menu", description: "Hostel mess menu.", extra: false, defaultEnabled: true },
  { id: "laundry", label: "Laundry", description: "Laundry view.", extra: false, defaultEnabled: true },
  { id: "outing", label: "Outing", description: "Outing view.", extra: false, defaultEnabled: true },
  { id: "club-hub", label: "Club hub", description: "Clubs hub.", extra: false, defaultEnabled: true },
  { id: "events", label: "Events", description: "Events listing.", extra: false, defaultEnabled: true },
  { id: "registration", label: "Registration", description: "Event registration.", extra: false, defaultEnabled: true },
  { id: "event-list", label: "Event list", description: "Event list.", extra: false, defaultEnabled: true },
  { id: "event-detail", label: "Event detail", description: "Event detail view.", extra: false, defaultEnabled: true },
  {
    id: "catalog-search",
    label: "Catalog search",
    description: "Library catalog search.",
    extra: false,
    defaultEnabled: true,
  },
  { id: "dues", label: "Dues", description: "Library dues view.", extra: false, defaultEnabled: true },
  {
    id: "app-lock",
    label: "App lock",
    description: "Lock the app (redesign extra, available in both designs).",
    extra: true,
    defaultEnabled: false,
  },
  {
    id: "borrowed-books",
    label: "Borrowed books",
    description: "Library borrowed books (redesign extra, available in both designs).",
    extra: true,
    defaultEnabled: true,
  },
  {
    id: "status-page",
    label: "Status page",
    description: "Status page (redesign extra, available in both designs).",
    extra: true,
    defaultEnabled: true,
  },
  {
    id: "games",
    label: "Games",
    description: "Games (redesign extra, available in both designs).",
    extra: true,
    defaultEnabled: false,
  },
  { id: "bus-finder", label: "Bus finder", description: "Transport/bus finder.", extra: false, defaultEnabled: true },
  { id: "payments", label: "Payments", description: "Payments module.", extra: false, defaultEnabled: true },
  { id: "cabshare", label: "Cab share", description: "Cab share module.", extra: false, defaultEnabled: true },
  { id: "community-feed", label: "Community feed", description: "Community feed.", extra: false, defaultEnabled: true },
  {
    id: "free-classrooms",
    label: "Free classrooms",
    description: "Free classrooms finder.",
    extra: false,
    defaultEnabled: true,
  },
  {
    id: "faculty-schedule",
    label: "Faculty schedule",
    description: "Faculty schedule lookup.",
    extra: false,
    defaultEnabled: true,
  },
  { id: "friend-finder", label: "Friend finder", description: "Friend finder.", extra: false, defaultEnabled: true },
  {
    id: "paper-scanner",
    label: "Paper scanner",
    description: "Paper scanner tool.",
    extra: false,
    defaultEnabled: true,
  },
  { id: "more-hub", label: "More hub", description: "More/utilities hub.", extra: false, defaultEnabled: true },
  { id: "about", label: "About", description: "About page.", extra: false, defaultEnabled: true },
  { id: "feedback", label: "Feedback", description: "Feedback/report page.", extra: false, defaultEnabled: true },
];

const DESIGN_SYSTEM_IDS: DesignSystemId[] = ["classic", "neobrutalism", "minimalist"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readCurrentDesignSystem(): DesignSystemId {
  try {
    const v = localStorage.getItem("designSystem");
    if (v === "classic" || v === "neobrutalism" || v === "minimalist") return v;
    if (v === null && typeof document !== "undefined") {
      // Mirror getDesignSystem: fall back to the root attribute only when
      // storage has no value at all, never over an explicitly stored one.
      const attr = document.documentElement.dataset.designSystem;
      if (attr === "classic" || attr === "neobrutalism" || attr === "minimalist") return attr;
    }
  } catch {
    // ignore
  }
  return "classic";
}

function parseFlatDecisionMap(value: unknown): FeatureDecisionMap {
  if (!isRecord(value)) return {};
  const out: FeatureDecisionMap = {};
  for (const [k, v] of Object.entries(value)) {
    if (isRecord(v) && typeof v.enabled === "boolean") {
      out[k] = {
        enabled: v.enabled,
        ...(typeof v.variant === "string" && v.variant ? { variant: v.variant } : {}),
      };
    }
  }
  return out;
}

const EMPTY_DECISIONS: FeatureDecisionMap = Object.freeze({}) as FeatureDecisionMap;
let cachedRaw: string | null | undefined = undefined;
let cachedByDs: Partial<Record<DesignSystemId, FeatureDecisionMap>> = {};

function readRaw(): string | null {
  try {
    return localStorage.getItem(FEATURE_DECISIONS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function normalizeAll(raw: string | null): FeatureDecisionsByDesignSystem {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};

    const hasDsKeys = DESIGN_SYSTEM_IDS.some((id) => id in parsed);
    const looksPerDs = hasDsKeys && DESIGN_SYSTEM_IDS.every((id) => !(id in parsed) || isRecord(parsed[id]));

    if (looksPerDs) {
      const out: FeatureDecisionsByDesignSystem = {};
      for (const id of DESIGN_SYSTEM_IDS) {
        const v = parsed[id];
        if (v !== undefined) out[id] = parseFlatDecisionMap(v);
      }
      // legacy migration case: if only one DS present, that's fine
      return out;
    }

    // Legacy flat shape: apply same decisions to all design systems (preserves existing behavior).
    const flat = parseFlatDecisionMap(parsed);
    if (Object.keys(flat).length === 0) return {};
    return { classic: { ...flat }, neobrutalism: { ...flat }, minimalist: { ...flat } };
  } catch {
    return {};
  }
}

function getAllFeatureDecisions(): FeatureDecisionsByDesignSystem {
  const raw = readRaw();
  if (cachedRaw !== raw) {
    cachedRaw = raw;
    const all = normalizeAll(raw);
    cachedByDs = {
      classic: Object.keys(all.classic ?? {}).length ? (all.classic as FeatureDecisionMap) : EMPTY_DECISIONS,
      neobrutalism: Object.keys(all.neobrutalism ?? {}).length
        ? (all.neobrutalism as FeatureDecisionMap)
        : EMPTY_DECISIONS,
      minimalist: Object.keys(all.minimalist ?? {}).length ? (all.minimalist as FeatureDecisionMap) : EMPTY_DECISIONS,
    };
  }
  return {
    classic: cachedByDs.classic ?? EMPTY_DECISIONS,
    neobrutalism: cachedByDs.neobrutalism ?? EMPTY_DECISIONS,
    minimalist: cachedByDs.minimalist ?? EMPTY_DECISIONS,
  };
}

/** Cached snapshot for useSyncExternalStore: stable reference unless storage content changes. */
export function getFeatureDecisions(designSystemId?: DesignSystemId): FeatureDecisionMap {
  const ds = designSystemId ?? readCurrentDesignSystem();
  const all = getAllFeatureDecisions();
  return all[ds] ?? EMPTY_DECISIONS;
}

export function setFeatureDecision(
  featureId: string,
  decision: FeatureDecision,
  designSystemId?: DesignSystemId,
): void {
  const ds = designSystemId ?? readCurrentDesignSystem();
  try {
    const all = getAllFeatureDecisions();
    const current = { ...(all[ds] ?? {}) };
    current[featureId] = decision;
    const next: FeatureDecisionsByDesignSystem = {
      classic: { ...(all.classic ?? {}) },
      neobrutalism: { ...(all.neobrutalism ?? {}) },
      minimalist: { ...(all.minimalist ?? {}) },
      [ds]: current,
    };
    const raw = JSON.stringify(next);
    localStorage.setItem(FEATURE_DECISIONS_STORAGE_KEY, raw);
    // Notify useSyncExternalStore subscribers; callers that only write
    // localStorage (tests, direct setFeatureDecision) would otherwise leave
    // already-mounted gates showing the stale decision.
    if (typeof window !== "undefined") window.dispatchEvent(new Event("design-system:features"));
    cachedRaw = raw;
    cachedByDs = {
      classic: Object.keys(next.classic ?? {}).length ? (next.classic as FeatureDecisionMap) : EMPTY_DECISIONS,
      neobrutalism: Object.keys(next.neobrutalism ?? {}).length
        ? (next.neobrutalism as FeatureDecisionMap)
        : EMPTY_DECISIONS,
      minimalist: Object.keys(next.minimalist ?? {}).length ? (next.minimalist as FeatureDecisionMap) : EMPTY_DECISIONS,
    };
  } catch {
    // ignore
  }
}

export function getFeatureDef(featureId: string): FeatureDef | undefined {
  return KNOWN_FEATURES.find((f) => f.id === featureId);
}

/** Resolve whether a feature is enabled. Defaults come from KNOWN_FEATURES, then true. */
export function isFeatureEnabled(featureId: string, decisions?: FeatureDecisionMap): boolean {
  const map = decisions ?? getFeatureDecisions();
  const explicit = map[featureId];
  if (explicit) return explicit.enabled;
  const def = getFeatureDef(featureId);
  if (def) return def.defaultEnabled;
  return true;
}

/** Resolve a feature's selected UX variant. Defaults come from KNOWN_FEATURES. */
export function getFeatureVariant(featureId: string, decisions?: FeatureDecisionMap): string | undefined {
  const map = decisions ?? getFeatureDecisions();
  const explicit = map[featureId];
  if (explicit?.variant) return explicit.variant;
  const def = getFeatureDef(featureId);
  return def?.defaultVariant;
}

export function listKnownFeatures(): FeatureDef[] {
  return KNOWN_FEATURES;
}
