import type { DesignSystemId } from "@/lib/designSystem/types";
import type { FeatureDecisionMap } from "@/lib/designSystem/features";
import { resolveScreen } from "@/lib/designSystem/engine";
import type { ScreenId } from "@/lib/designSystem/screens";

type GateEntry = { screenId: ScreenId; featureId?: string };

const MAP: Record<string, GateEntry> = {
  home: { screenId: "home" },
  attendance: { screenId: "attendance" },
  calendar: { screenId: "attendance", featureId: "calendar" },
  od: { screenId: "attendance", featureId: "od-tracker" },
  circulars: { screenId: "attendance" },
  predictor: { screenId: "attendance" },
  "tool-od-hours": { screenId: "attendance", featureId: "od-tracker" },
  "attendance-circulars": { screenId: "attendance" },
  hostel: { screenId: "hostel" },
  "hostel-panel": { screenId: "hostel" },
  "hostel-overview": { screenId: "hostel" },
  "hostel-mess": { screenId: "hostel", featureId: "mess-menu" },
  "hostel-laundry": { screenId: "hostel", featureId: "laundry" },
  "hostel-leave": { screenId: "hostel", featureId: "outing" },
  "hostel-counselling": { screenId: "hostel" },
  clubs: { screenId: "clubs", featureId: "club-hub" },
  events: { screenId: "events", featureId: "event-list" },
  libraries: { screenId: "libraries" },
  exams: { screenId: "exams" },
  "academics-grades": { screenId: "exams" },
  "tool-grades-modal": { screenId: "exams" },
  transport: { screenId: "transport", featureId: "bus-finder" },
  dayscholar: { screenId: "transport", featureId: "bus-finder" },
  "ds-bus-finder": { screenId: "transport", featureId: "bus-finder" },
  "tr-bus-routes": { screenId: "transport", featureId: "bus-finder" },
  "tr-placements": { screenId: "transport", featureId: "bus-finder" },
  "ds-transport-reg": { screenId: "transport", featureId: "bus-finder" },
  payments: { screenId: "payments", featureId: "payments" },
  cabshare: { screenId: "cabshare", featureId: "cabshare" },
  "tools-cabshare": { screenId: "cabshare", featureId: "cabshare" },
  community: { screenId: "community", featureId: "community-feed" },
  "free-class": { screenId: "free-classrooms", featureId: "free-classrooms" },
  "faculty-schedule": { screenId: "faculty-schedule", featureId: "faculty-schedule" },
  "friend-finder": { screenId: "friend-finder", featureId: "friend-finder" },
  "paper-scanner": { screenId: "paper-scanner", featureId: "paper-scanner" },
  profile: { screenId: "settings" },
  more: { screenId: "more", featureId: "more-hub" },
  "student-report": { screenId: "more", featureId: "more-hub" },
  about: { screenId: "about", featureId: "about" },
  feedback: { screenId: "feedback", featureId: "feedback" },
  "help-feedback": { screenId: "feedback", featureId: "feedback" },
  "help-bug": { screenId: "feedback", featureId: "feedback" },
  "tool-feedback-status": { screenId: "feedback", featureId: "feedback" },
  "acad-circulars": { screenId: "attendance" },
  "acad-timetable": { screenId: "attendance" },
  "academics-schedule": { screenId: "attendance" },
};

/** Returns false when the mapped screen/feature is explicitly disabled for the given design system. */
export function isNavEntryEnabled(
  tabId: string,
  designSystemId: DesignSystemId,
  decisions: FeatureDecisionMap,
): boolean {
  const entry = MAP[tabId];
  if (!entry) return true;
  const resolved = resolveScreen(entry.screenId, designSystemId, decisions);
  if (!resolved) return true;
  if (entry.featureId) return resolved.enabledFeatures.includes(entry.featureId);
  return resolved.enabledFeatures.length > 0;
}

export function getNavGateMap(): Record<string, GateEntry> {
  return MAP;
}

/** Normalize command palette IDs (registry emits `registry-<id>`) to nav gate IDs. */
export function normalizeCommandNavId(commandId: string): string {
  return commandId.startsWith("registry-") ? commandId.slice("registry-".length) : commandId;
}
