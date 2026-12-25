import { describe, expect, it, vi } from "vitest";
import { noteOpenedFrom, prepareEvent, routePageView, takeOpenedFrom } from "../lib/posthogEvents";

const LIVE = "amazecc.com";

describe("what is sent to PostHog", () => {
  it.each(["$autocapture", "$conversations_loaded"])("leaves out %s", (event) => {
    expect(prepareEvent({ event }, LIVE)).toBeNull();
  });

  it.each(["$pageview", "modal_opened", "$rageclick", "$exception"])("keeps %s", (event) => {
    expect(prepareEvent({ event }, LIVE)).toEqual({ event });
  });

  it("takes page speed from a sample only", () => {
    expect(prepareEvent({ event: "$web_vitals" }, LIVE, false)).toBeNull();
    expect(prepareEvent({ event: "$web_vitals" }, LIVE, true)).not.toBeNull();
  });

  it.each(["localhost", "127.0.0.1", "192.168.31.51"])("counts nobody on %s", (host) => {
    expect(prepareEvent({ event: "$pageview" }, host)).toBeNull();
  });

  it("still cleans page addresses", () => {
    const sent = prepareEvent(
      { event: "$pageview", properties: { $current_url: "https://amazecc.com/share/ffcs/?d=PLAN" } },
      LIVE,
    );
    expect(sent?.properties?.$current_url).toBe("https://amazecc.com/share/ffcs/");
  });
});

describe("pages outside the main app", () => {
  it("names them, and keeps a shared timetable out", () => {
    expect(routePageView("https://amazecc.com/ffcs/")).toMatchObject({ screen_name: "ffcs" });
    const shared = routePageView("/share/ffcs/?d=PLAN");
    expect(shared).toMatchObject({ screen_name: "shared-timetable" });
    expect(JSON.stringify(shared)).not.toContain("PLAN");
  });

  it.each(["/", "/?tab=academics", "/predictor", "/friend-finder"])("leaves %s to count itself", (path) => {
    expect(routePageView(path)).toBeNull();
  });
});

describe("which menu opened a page", () => {
  it("is used once, and forgotten if no page followed", () => {
    vi.useFakeTimers();
    noteOpenedFrom("sidebar");
    expect(takeOpenedFrom()).toBe("sidebar");
    expect(takeOpenedFrom()).toBeUndefined();
    noteOpenedFrom("search");
    vi.advanceTimersByTime(5000);
    expect(takeOpenedFrom()).toBeUndefined();
    vi.useRealTimers();
  });
});
