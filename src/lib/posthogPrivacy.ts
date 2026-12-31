/**
 * Keeps usage analytics (PostHog and Google Analytics) from naming students.
 *
 * Separate from `posthog.ts` because `instrumentation-client.ts` needs these
 * before it starts PostHog. PostHog calls go through the lazy client proxy so
 * this module never statically imports `posthog-js`.
 */
import posthog, { whenPostHogReady } from "./posthogClient";

/**
 * Test whether an identifier matches the standard VIT registration number format (e.g. 25BLC1081, 21BCE0001).
 * Typically: 2 digits (admission year) + 2-5 uppercase letters (branch/school) + 3-5 digits (sequence).
 * Purely numeric IDs (e.g. 20626703, 2025001264) are application/enrollment numbers, not registration numbers.
 */
export function isRegistrationNumber(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim().toUpperCase();
  return /^[0-9]{2}[A-Z]{2,5}[0-9]{3,5}$/.test(trimmed);
}

/**
 * Forget an identity saved by an older version of the app.
 *
 * Analytics used to be filed under the student's registration number and name,
 * and PostHog keeps that on the device. Resetting gives the device a random ID,
 * which is all usage analytics needs.
 */
export function forgetPostHogIdentity(): void {
  // The lazy stand-in has no distinct ID until posthog-js loads. Run the check
  // in the same ordered queue after init so startup cannot read undefined and
  // skip resetting a legacy identity.
  whenPostHogReady(() => {
    try {
      const ph = posthog as unknown as {
        get_distinct_id?: () => string;
        get_property?: (key: string) => unknown;
      };
      const id = ph.get_distinct_id?.() ?? "";
      const named = ["registration_number", "name"].some((key) => ph.get_property?.(key) !== undefined);
      if (named || isRegistrationNumber(id) || /^\d{6,12}$/.test(id)) posthog.reset();
    } catch (err) {
      console.debug("[PostHog forget identity]", err);
    }
  });
}

/**
 * The student's code for analytics, saved at sign-in.
 *
 * The API makes it from their VTOP ID with a secret that never leaves the
 * server. A plain hash made here would not hide anything: registration numbers
 * are few enough to try them all.
 */
export const ANALYTICS_CODE_KEY = "amazecc_analytics_code";
const CODE_PREFIX = "student_";

export function saveAnalyticsCode(code: unknown): void {
  if (typeof code !== "string" || !/^[0-9a-f]{16}$/.test(code)) return;
  try {
    localStorage.setItem(ANALYTICS_CODE_KEY, code);
  } catch {
    /* storage blocked: analytics stays on its random ID */
  }
}

/**
 * The parts of a registration number many students share: 24BCE1234 gives
 * admission year 2024 and branch BCE. The rest, which names one student, stays out.
 */
export function studentGroup(registrationNumber: string): Record<string, unknown> {
  if (!isRegistrationNumber(registrationNumber)) return {};
  const [, year, branch] = /^(\d{2})([A-Z]+)/.exec(registrationNumber.trim().toUpperCase())!;
  return { admission_year: 2000 + Number(year), branch };
}

/** What was last sent about this student, so it is sent again only when it changes. */
const SENT_KEY = "amazecc_analytics_sent";

/** File usage under the student's code, the same one on each of their devices. */
export function identifyStudent(properties: Record<string, unknown> = {}): void {
  whenPostHogReady(() => {
    try {
      const code = localStorage.getItem(ANALYTICS_CODE_KEY);
      if (!code) return;
      const id = `${CODE_PREFIX}${code}`;
      const sent = JSON.stringify([id, properties]);
      if (posthog.get_distinct_id() === id && localStorage.getItem(SENT_KEY) === sent) return;
      posthog.identify(id, properties);
      localStorage.setItem(SENT_KEY, sent);
    } catch (err) {
      console.debug("[PostHog identify]", err);
    }
  });
}

/** After sign-out, stop filing this device's usage under the student who left. */
export function forgetStudent(): void {
  whenPostHogReady(() => {
    try {
      if (posthog.get_distinct_id().startsWith(CODE_PREFIX)) posthog.reset();
    } catch (err) {
      console.debug("[PostHog forget student]", err);
    }
  });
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

/** Give Google Analytics the clean address, which it otherwise reads from the page itself. */
export function setGoogleAnalyticsAddress(address: string): void {
  const w = window as unknown as { dataLayer?: unknown[] };
  const queue = (w.dataLayer ??= []);
  // gtag only understands an `arguments` object, not an array.
  (function (..._command: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    queue.push(arguments);
  })("set", {
    page_location: cleanAddress(new URL(address, window.location.href).href),
    page_referrer: cleanAddress(document.referrer),
  });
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
