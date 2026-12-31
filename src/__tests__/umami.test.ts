import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CODE = "student_0123456789abcdef";
const LIVE = "amazecc.com";
const page = {
  event: "$pageview",
  properties: {
    distinct_id: CODE,
    token: "phc_x",
    $current_url: "https://amazecc.com/share/ffcs/?d=PLAN",
    screen_name: "academics",
    sub_tab: "marks",
    feature_name: "Marks",
  },
};
type Sent = { type: string; payload: Record<string, unknown> };
let sent: Sent[];
let tokens: (string | undefined)[];

async function load(configured: boolean) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_UMAMI_HOST", configured ? "https://stats.example/" : "");
  vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", configured ? "site" : "");
  const { prepareEvent } = await import("../lib/posthogEvents");
  return prepareEvent;
}

beforeEach(() => {
  sent = [];
  tokens = [];
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: { body: string; headers: Record<string, string> }) => {
      expect(url).toBe("https://stats.example/api/send");
      sent.push(JSON.parse(init.body));
      tokens.push(init.headers["x-umami-cache"]);
      return new Response(JSON.stringify({ cache: "visit" }));
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("usage on our own server", () => {
  it("changes nothing until the server is set up", async () => {
    const prepareEvent = await load(false);
    expect(prepareEvent(page, LIVE)?.event).toBe("$pageview");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("counts a page under its name, without its address or PostHog's fields", async () => {
    const prepareEvent = await load(true);
    expect(prepareEvent(page, LIVE)).toBeNull();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: "event", payload: { id: CODE, url: "/academics/marks", title: "Marks" } });
    expect(sent[0].payload).not.toHaveProperty("name");
    expect(JSON.stringify(sent)).not.toMatch(/PLAN|phc_x/);
  });

  it("names other events, and keeps a visit together", async () => {
    const prepareEvent = await load(true);
    prepareEvent(page, LIVE);
    prepareEvent({ event: "modal_opened", properties: { distinct_id: CODE, modal_name: "Sync" } }, LIVE);
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1].payload).toMatchObject({ name: "modal_opened", data: { modal_name: "Sync" } });
    expect(tokens).toEqual([undefined, "visit"]);
  });

  it("labels a build only when it has a label", async () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_TAG", "new-look");
    (await load(true))(page, LIVE);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_TAG", "");
    (await load(true))(page, LIVE);
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[0].payload.tag).toBe("new-look");
    expect(sent[1].payload).not.toHaveProperty("tag");
  });

  it("sends year and branch once", async () => {
    const prepareEvent = await load(true);
    localStorage.setItem("amazecc_analytics_sent", JSON.stringify([CODE, { admission_year: 2024, branch: "BCE" }]));
    prepareEvent(page, LIVE);
    prepareEvent(page, LIVE);
    await vi.waitFor(() => expect(sent).toHaveLength(3));
    expect(sent.map((s) => s.type)).toEqual(["event", "identify", "event"]);
    expect(sent[1].payload).toMatchObject({ id: CODE, data: { admission_year: 2024, branch: "BCE" } });
  });

  it.each([
    "$exception",
    "$rageclick",
    "$identify",
    "survey sent",
    "$survey_sent",
    "feedback_submitted",
    "app_warning",
  ])("leaves %s to PostHog", async (event) => {
    const prepareEvent = await load(true);
    expect(prepareEvent({ event }, LIVE)?.event).toBe(event);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("counts nobody on a developer's computer", async () => {
    const prepareEvent = await load(true);
    expect(prepareEvent(page, "localhost")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
