import { SCREEN_DEFINITIONS, type ScreenId } from "./screens";

const CANONICAL_SCREEN_IDS = new Set<string>(SCREEN_DEFINITIONS.map((screen) => screen.id));

/** Dashboard route tabs that differ from their canonical screen id. */
const ROUTE_SCREEN_ALIASES: Record<string, ScreenId> = {
  calendar: "attendance",
  od: "attendance",
  circulars: "attendance",
  predictor: "attendance",
  academics: "exams",
  profile: "settings",
  dayscholar: "transport",
  "free-class": "free-classrooms",
  "student-report": "more",
};

const DEFAULT_SCREEN_ID: ScreenId = "home";

/**
 * Map a dashboard route/tab id to its canonical screen id so screen-level
 * design-system, UX, provider, and component overrides resolve consistently.
 */
export function resolveRouteScreenId(route: string): ScreenId {
  const key = route.trim().toLowerCase();
  if (CANONICAL_SCREEN_IDS.has(key)) return key as ScreenId;
  return ROUTE_SCREEN_ALIASES[key] ?? DEFAULT_SCREEN_ID;
}
