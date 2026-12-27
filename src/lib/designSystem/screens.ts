import type { DesignSystemId, PrimitiveName } from "./types";

export type ScreenId = "home" | "attendance" | "exams" | "settings" | "hostel" | "clubs" | "events" | "libraries";

export interface ScreenDefinition {
  id: ScreenId;
  label: string;
  /** Primitives composed by this screen (base). */
  primitives: PrimitiveName[];
  /** Feature ids available on this screen (available in both design systems by default). */
  features: string[];
  /** Per-design-system overrides (additive/replace as needed). */
  overrides?: Partial<Record<DesignSystemId, { primitives?: PrimitiveName[]; features?: string[] }>>;
}

export const SCREEN_DEFINITIONS: ScreenDefinition[] = [
  {
    id: "home",
    label: "Home / Dashboard",
    primitives: ["card", "button", "badge", "tabs", "sheet"],
    features: ["upcoming-classes", "attendance-summary", "tasks", "quick-actions", "games"],
  },
  {
    id: "attendance",
    label: "Attendance",
    primitives: ["card", "button", "badge", "tabs", "sheet", "skeleton"],
    features: ["course-list", "calendar", "od-tracker", "day-detail"],
  },
  {
    id: "exams",
    label: "Exams & Marks",
    primitives: ["card", "button", "badge", "tabs", "sheet", "dialog"],
    features: ["marks", "gpa", "exam-schedule", "grade-calculator"],
  },
  {
    id: "settings",
    label: "Settings",
    primitives: ["card", "button", "badge", "input", "separator", "sheet", "dialog", "tabs", "toggle-group"],
    features: ["appearance", "design-system", "sync", "account", "data-export", "status-page", "app-lock"],
  },
  {
    id: "hostel",
    label: "Hostel",
    primitives: ["card", "button", "badge", "tabs", "sheet"],
    features: ["mess-menu", "laundry", "outing"],
  },
  {
    id: "clubs",
    label: "Clubs & Events",
    primitives: ["card", "button", "badge", "tabs", "sheet", "dialog", "skeleton"],
    features: ["club-hub", "events", "registration"],
  },
  {
    id: "events",
    label: "Events",
    primitives: ["card", "button", "badge", "sheet", "skeleton"],
    features: ["event-list", "event-detail"],
  },
  {
    id: "libraries",
    label: "Libraries",
    primitives: ["card", "button", "badge", "sheet", "input", "dialog"],
    features: ["catalog-search", "borrowed-books", "dues"],
  },
];
