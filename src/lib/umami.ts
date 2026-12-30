/**
 * Usage counts go to our own Umami server; PostHog keeps errors, surveys,
 * feedback and the support chat.
 *
 * PostHog's free plan stops at 1 million events a month and ran out twice in
 * 2026. Umami has no such limit. Off until both settings exist, and until then
 * everything still goes to PostHog.
 *
 * No Umami script on the page: the events are the ones the app already makes,
 * so the names stay the same and nothing is read from the screen.
 */
const HOST = (process.env.NEXT_PUBLIC_UMAMI_HOST || "").replace(/\/+$/, "");
const WEBSITE = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || "";
/** Tells one build from another in Umami's filters, e.g. "new-look". */
const TAG = process.env.NEXT_PUBLIC_UMAMI_TAG || "";

/** Written by `identifyStudent`: [student code, year, branch...]. */
const STUDENT_KEY = "amazecc_analytics_sent";
/** The same text once Umami has it, so it is sent once per device. */
const STUDENT_SENT_KEY = "amazecc_umami_sent";

/** PostHog's own `$...` events stay there, and so do these of ours. */
const POSTHOG_ONLY = new Set(["feedback_submitted", "app_warning"]);

type UsageEvent = { event?: string; properties?: Record<string, unknown> };

export function umamiConfigured(): boolean {
  return Boolean(HOST && WEBSITE);
}

export function isUsageEvent(name: string): boolean {
  if (name === "$pageview") return true;
  return Boolean(name) && !name.startsWith("$") && !name.startsWith("survey ") && !POSTHOG_ONLY.has(name);
}

/** Our own details only: no `$...` fields, tokens or page addresses. */
function ownDetails(properties: Record<string, unknown>): Record<string, string | number | boolean> {
  const own: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (key.startsWith("$") || key.startsWith("current_") || key === "token" || key === "distinct_id") continue;
    if (typeof value === "string") own[key] = value.slice(0, 500);
    else if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) own[key] = value;
  }
  return own;
}

/** Most pages share the address "/", so a page is counted under its own name. */
function pagePath(properties: Record<string, unknown>): string {
  const screen = properties.screen_name ?? properties.current_screen ?? "app";
  const tab = "screen_name" in properties ? properties.sub_tab : properties.current_subtab;
  return `/${[screen, tab]
    .filter(Boolean)
    .map((part) => encodeURIComponent(String(part)))
    .join("/")}`;
}

/** What Umami is sent for one event. */
export function toUmami({ event = "", properties = {} }: UsageEvent, website: string, hostname: string) {
  const isPage = event === "$pageview";
  return {
    website,
    hostname,
    url: pagePath(properties),
    title: String(properties.feature_name ?? ""),
    ...(isPage ? {} : { name: event.slice(0, 50) }),
    data: ownDetails(properties),
    ...(TAG ? { tag: TAG } : {}),
    // The student's code, or a random ID. Without it Umami tells visitors apart
    // by network address, and a whole hostel can share one.
    ...(typeof properties.distinct_id === "string" ? { id: properties.distinct_id } : {}),
    ...(typeof window === "undefined"
      ? {}
      : { language: navigator.language, screen: `${window.screen.width}x${window.screen.height}` }),
  };
}

/** Umami's own token for this visit: returned by each call, sent with the next. */
let visit: { id: unknown; token: string } | null = null;

async function send(type: "event" | "identify", payload: Record<string, unknown>): Promise<boolean> {
  try {
    const res = await fetch(`${HOST}/api/send`, {
      method: "POST",
      keepalive: true,
      credentials: "omit",
      headers: {
        "Content-Type": "application/json",
        ...(visit && visit.id === payload.id ? { "x-umami-cache": visit.token } : {}),
      },
      body: JSON.stringify({ type, payload }),
    });
    if (!res.ok) return false;
    const { cache } = (await res.json()) as { cache?: string };
    if (cache) visit = { id: payload.id, token: cache };
    return true;
  } catch {
    // Counting must never get in a student's way.
    return false;
  }
}

/** Year, branch and so on, once per device and again when they change. */
async function sendStudentGroup(id: unknown, base: Record<string, unknown>): Promise<void> {
  try {
    const saved = localStorage.getItem(STUDENT_KEY);
    if (!saved || saved === localStorage.getItem(STUDENT_SENT_KEY)) return;
    const [code, details] = JSON.parse(saved) as [string, Record<string, unknown>];
    if (code !== id) return;
    const { website, hostname } = base;
    if (await send("identify", { website, hostname, id, data: ownDetails(details) })) {
      localStorage.setItem(STUDENT_SENT_KEY, saved);
    }
  } catch {
    /* storage blocked */
  }
}

// One at a time: the first answer carries the token that keeps a visit together.
let queue: Promise<unknown> = Promise.resolve();

export function sendToUmami(event: UsageEvent): Promise<unknown> {
  const payload = toUmami(event, WEBSITE, window.location.hostname);
  queue = queue.then(async () => {
    await send("event", payload);
    await sendStudentGroup(payload.id, payload);
  });
  return queue;
}
