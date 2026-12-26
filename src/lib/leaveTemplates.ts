/**
 * Leave / outing templates (backlog #49): the type, place and reason a
 * student types again every weekend. Dates are never part of a template.
 * Saved ones live on this device only.
 */
export interface LeaveTemplate {
  id: string;
  name: string;
  type: string;
  place: string;
  reason: string;
  builtIn?: boolean;
}

export const BUILT_IN_TEMPLATES: LeaveTemplate[] = [
  {
    id: "home-weekend",
    name: "Weekend at home",
    type: "Home",
    place: "Home town",
    reason: "Visiting family for the weekend",
    builtIn: true,
  },
  {
    id: "city-outing",
    name: "Outing in the city",
    type: "Outing",
    place: "Chennai",
    reason: "Shopping for essentials",
    builtIn: true,
  },
  {
    id: "medical",
    name: "Medical visit",
    type: "Emergency",
    place: "Hospital",
    reason: "Medical appointment",
    builtIn: true,
  },
];

const KEY = "amazecc-leave-templates";
const MAX = 6;

export function readLeaveTemplates(): LeaveTemplate[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (t): t is LeaveTemplate =>
        !!t && ["id", "name", "type", "place", "reason"].every((k) => typeof (t as any)[k] === "string"),
    );
  } catch {
    return [];
  }
}

/** Saves (or replaces, by name) a template; newest first, at most six. */
export function saveLeaveTemplate(t: Omit<LeaveTemplate, "id" | "builtIn">): LeaveTemplate[] {
  const name = t.name.trim() || `${t.type} to ${t.place}`.trim();
  const rest = readLeaveTemplates().filter((x) => x.name.toLowerCase() !== name.toLowerCase());
  const next = [
    { ...t, name, id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` },
    ...rest,
  ].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removeLeaveTemplate(id: string): LeaveTemplate[] {
  const next = readLeaveTemplates().filter((t) => t.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}
