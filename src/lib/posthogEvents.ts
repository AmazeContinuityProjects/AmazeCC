/**
 * What the app sends to PostHog, and what it leaves out.
 *
 * The free plan counts 1 million events a month, and in December 2026 it ran
 * out in 16 days: nothing was counted for the two weeks after. Two thirds were
 * no use to anyone (taps without the button's name, three events for one page,
 * four for one window). So: one event for a page, one for a window, one for
 * something done, and samples of the technical ones.
 *
 * | Event | When | Useful properties |
 * |---|---|---|
 * | `$pageview` | a page is opened | `screen_name`, `sub_tab`, `feature_name`, `opened_from` |
 * | `modal_opened` | a window or sheet opens | `modal_name`, `feature_category` |
 * | `feature_used` | something is done, not just opened | `feature_category`, `action` |
 * | `settings_changed` | a setting is changed | `key` |
 * | `sync_finished` | a sync the student sees ends | `result` |
 *
 * Once our Umami server is set up, all five go there instead (lib/umami.ts).
 *
 * No import from `posthog.ts` here: that module starts PostHog.
 */
import { isUsageEvent, sendToUmami, umamiConfigured } from "./umami";

/** One page load in ten reports its speed: plenty for a median. */
export const WEB_VITALS_SHARE = 0.1;
const reportsVitals = Math.random() < WEB_VITALS_SHARE;

/**
 * Never sent. PostHog still watches taps, because `$rageclick` (someone
 * tapping the same thing over and over) needs that and is worth having.
 */
const DROPPED = new Set(["$autocapture", "$conversations_loaded"]);

/** A developer's own computer would count as a student. */
export function isDevHost(host: string): boolean {
  return /^(localhost|127\.|192\.168\.|10\.|\[::1\])/.test(host);
}

/**
 * A page address without its fragment and query, except campaign tags (`utm_*`).
 * Shared FFCS links carry the whole timetable in the query.
 */
export function cleanAddress(address: string): string {
  const base = address.replace(/[?#].*$/, "");
  const query = /\?([^#]*)/.exec(address)?.[1] ?? "";
  const tags = query.split("&").filter((part) => /^utm_[a-z_]+=/i.test(part));
  return tags.length ? `${base}?${tags.join("&")}` : base;
}

/** Clean the page addresses in a PostHog event before it is sent. */
export function stripAddressDetails<T extends { properties?: Record<string, unknown> } | null>(event: T): T {
  if (!event) return event;
  const scrub = (bag: unknown) => {
    if (!bag || typeof bag !== "object") return;
    const values = bag as Record<string, unknown>;
    for (const [key, value] of Object.entries(values)) {
      if (/^\$.*(url|referrer)$/i.test(key) && key !== "$session_recording_url" && typeof value === "string") {
        values[key] = cleanAddress(value);
      }
    }
  };
  const e = event as unknown as Record<string, unknown> & { properties?: Record<string, unknown> };
  for (const bag of [e.properties, e.$set, e.$set_once, e.properties?.$set, e.properties?.$set_once]) scrub(bag);
  return event;
}

type PostHogEvent = { event?: string; properties?: Record<string, unknown> } | null;

/** PostHog's `before_send`: the last stop for every event. */
export function prepareEvent<T extends PostHogEvent>(
  event: T,
  host = typeof window === "undefined" ? "" : window.location.hostname,
  vitals = reportsVitals,
): T | null {
  if (!event || isDevHost(host)) return null;
  if (DROPPED.has(event.event ?? "")) return null;
  if (event.event === "$web_vitals" && !vitals) return null;
  if (umamiConfigured()) {
    // Without page views, PostHog has nothing to match a page being left to.
    if (event.event === "$pageleave") return null;
    if (isUsageEvent(event.event ?? "")) {
      void sendToUmami(event);
      return null;
    }
  }
  return stripAddressDetails(event);
}

/** Pages outside the main app. The others count themselves (`trackScreenView`), with their sub-page. */
const ROUTES: Record<string, [screen: string, name: string]> = {
  "/ffcs": ["ffcs", "FFCS Planner"],
  "/share": ["shared-timetable", "Shared timetable"],
  "/share/ffcs": ["shared-timetable", "Shared timetable"],
  "/privacy": ["privacy", "Privacy policy"],
  "/terms": ["terms", "Terms"],
  "/status": ["status", "Status page"],
};

/** The page view to send for an address, or null when the page counts itself. */
export function routePageView(address: string): Record<string, unknown> | null {
  const path = address
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const route = ROUTES[path];
  if (!route) return null;
  const [screen_name, feature_name] = route;
  return { screen_name, feature_name, feature_category: screen_name === "ffcs" ? "ffcs_planner" : screen_name };
}

/** Which menu led to a page: tells "hard to find" from "not wanted". */
export type OpenedFrom = "sidebar" | "more_menu" | "bottom_bar" | "search" | "home" | "link";

let pending: { from: OpenedFrom; at: number } | null = null;

export function noteOpenedFrom(from: OpenedFrom): void {
  pending = { from, at: Date.now() };
}

/** Read once by the page view that follows; an old note belongs to no page. */
export function takeOpenedFrom(): OpenedFrom | undefined {
  const note = pending;
  pending = null;
  return note && Date.now() - note.at < 3000 ? note.from : undefined;
}
