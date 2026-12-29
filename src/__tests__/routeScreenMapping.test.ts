import { describe, expect, it } from "vitest";
import { resolveRouteScreenId } from "@/lib/designSystem/routeScreens";
import { SCREEN_DEFINITIONS, type ScreenId } from "@/lib/designSystem/screens";

describe("resolveRouteScreenId", () => {
  it("maps route aliases to canonical screen ids", () => {
    const aliases: Record<string, ScreenId> = {
      calendar: "attendance",
      od: "attendance",
      circulars: "attendance",
      predictor: "attendance",
      academics: "exams",
      profile: "settings",
      tools: "tools",
      "free-class": "free-classrooms",
      dayscholar: "transport",
      "student-report": "more",
    };

    for (const [route, expected] of Object.entries(aliases)) {
      expect(resolveRouteScreenId(route)).toBe(expected);
    }
  });

  it("resolves canonical screen ids to themselves", () => {
    for (const screen of SCREEN_DEFINITIONS) {
      expect(resolveRouteScreenId(screen.id)).toBe(screen.id);
    }
  });

  it("falls back to home for unknown routes", () => {
    expect(resolveRouteScreenId("unknown-route")).toBe("home");
    expect(resolveRouteScreenId("")).toBe("home");
  });

  it("maps every alias to a screen id that exists in SCREEN_DEFINITIONS", () => {
    const ids = new Set(SCREEN_DEFINITIONS.map((screen) => screen.id));
    const mapped = [
      "calendar",
      "od",
      "circulars",
      "predictor",
      "academics",
      "profile",
      "tools",
      "free-class",
      "dayscholar",
      "student-report",
      "home",
      "attendance",
      "exams",
      "settings",
    ].map((route) => resolveRouteScreenId(route));

    for (const id of mapped) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it("includes the tools screen definition", () => {
    const tools = SCREEN_DEFINITIONS.find((screen) => screen.id === "tools");
    expect(tools).toBeDefined();
    expect(tools?.label).toBe("Tools");
    expect(tools?.features).toContain("tools-hub");
  });
});
