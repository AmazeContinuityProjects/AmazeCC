import type { DesignSystemId, PrimitiveName } from "./types";

export type ScreenId =
  | "home"
  | "attendance"
  | "exams"
  | "settings"
  | "tools"
  | "hostel"
  | "clubs"
  | "events"
  | "libraries"
  | "transport"
  | "payments"
  | "cabshare"
  | "community"
  | "free-classrooms"
  | "faculty-schedule"
  | "friend-finder"
  | "paper-scanner"
  | "more"
  | "about"
  | "feedback";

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
    id: "tools",
    label: "Tools",
    primitives: ["card", "button", "badge", "tabs", "sheet"],
    features: ["tools-hub"],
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
  {
    id: "transport",
    label: "Transport / Bus",
    primitives: ["card", "button", "badge", "input", "sheet"],
    features: ["bus-finder"],
  },
  {
    id: "payments",
    label: "Payments",
    primitives: ["card", "button", "badge", "tabs"],
    features: ["payments"],
  },
  {
    id: "cabshare",
    label: "Cab Share",
    primitives: ["card", "button", "badge", "input"],
    features: ["cabshare"],
  },
  {
    id: "community",
    label: "Community",
    primitives: ["card", "button", "badge", "input"],
    features: ["community-feed"],
  },
  {
    id: "free-classrooms",
    label: "Free Classrooms",
    primitives: ["card", "button", "badge", "input"],
    features: ["free-classrooms"],
  },
  {
    id: "faculty-schedule",
    label: "Faculty Schedule",
    primitives: ["card", "button", "badge", "input"],
    features: ["faculty-schedule"],
  },
  {
    id: "friend-finder",
    label: "Friend Finder",
    primitives: ["card", "button", "badge", "input"],
    features: ["friend-finder"],
  },
  {
    id: "paper-scanner",
    label: "Paper Scanner",
    primitives: ["card", "button", "badge", "dialog"],
    features: ["paper-scanner"],
  },
  {
    id: "more",
    label: "More / Hub",
    primitives: ["card", "button", "badge", "tabs"],
    features: ["more-hub"],
  },
  {
    id: "about",
    label: "About",
    primitives: ["card", "button", "badge"],
    features: ["about"],
  },
  {
    id: "feedback",
    label: "Feedback",
    primitives: ["card", "button", "input"],
    features: ["feedback"],
  },
];
