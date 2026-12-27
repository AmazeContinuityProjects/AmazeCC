import { describe, it, expect } from "vitest";
import { resolveScreen } from "@/lib/designSystem";

describe("clubs and events screen definitions", () => {
  it("gates club-hub and event-list via decisions", () => {
    const clubs = resolveScreen("clubs", "neobrutalism", { "club-hub": { enabled: false } });
    expect(clubs?.features).toContain("club-hub");
    expect(clubs?.enabledFeatures).not.toContain("club-hub");

    const events = resolveScreen("events", "classic", { "event-list": { enabled: false } });
    expect(events?.enabledFeatures).not.toContain("event-list");
    expect(events?.features).toContain("event-detail");
  });
});
