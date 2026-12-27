import { describe, it, expect, beforeEach } from "vitest";
import {
  isFeatureEnabled,
  setFeatureDecision,
  getFeatureDecisions,
  resolveScreen,
  listKnownFeatures,
} from "@/lib/designSystem";

function ensureLocalStorage() {
  if (typeof localStorage !== "undefined" && typeof localStorage.clear === "function") return;
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
}

describe("feature decisions (per-feature settings)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("defaults to the known feature default when no decision is stored", () => {
    expect(isFeatureEnabled("design-system")).toBe(true);
    expect(isFeatureEnabled("app-lock")).toBe(false); // extra, default off
    expect(isFeatureEnabled("borrowed-books")).toBe(true); // extra, default on
  });

  it("respects an explicit stored decision", () => {
    setFeatureDecision("design-system", { enabled: false });
    expect(isFeatureEnabled("design-system")).toBe(false);
    expect(getFeatureDecisions()["design-system"]).toEqual({ enabled: false });
  });

  it("resolveScreen includes enabledFeatures filtered by decisions", () => {
    const decisions = { "design-system": { enabled: false }, appearance: { enabled: true } };
    const screen = resolveScreen("settings", "neobrutalism", decisions);
    expect(screen).not.toBeNull();
    expect(screen!.features).toContain("design-system");
    expect(screen!.enabledFeatures).toContain("appearance");
    expect(screen!.enabledFeatures).not.toContain("design-system");
  });

  it("lists known extras as available in both designs", () => {
    const extras = listKnownFeatures().filter((f) => f.extra);
    const ids = extras.map((f) => f.id);
    expect(ids).toContain("app-lock");
    expect(ids).toContain("borrowed-books");
    expect(ids).toContain("tasks");
    expect(ids).toContain("status-page");
    expect(ids).toContain("games");
    // all extras are declared (available in both) - no design-system-specific gating here
    expect(extras.every((f) => typeof f.label === "string" && f.label.length > 0)).toBe(true);
  });

  it("stores decisions per design system (independent choices)", () => {
    setFeatureDecision("tasks", { enabled: false }, "classic");
    setFeatureDecision("tasks", { enabled: true }, "neobrutalism");
    expect(getFeatureDecisions("classic")["tasks"]).toEqual({ enabled: false });
    expect(getFeatureDecisions("neobrutalism")["tasks"]).toEqual({ enabled: true });
    expect(isFeatureEnabled("tasks", getFeatureDecisions("classic"))).toBe(false);
    expect(isFeatureEnabled("tasks", getFeatureDecisions("neobrutalism"))).toBe(true);
  });

  it("migrates legacy flat decisions to both design systems", () => {
    localStorage.setItem("designSystem.featureDecisions", JSON.stringify({ "od-tracker": { enabled: false } }));
    expect(getFeatureDecisions("classic")["od-tracker"]).toEqual({ enabled: false });
    expect(getFeatureDecisions("neobrutalism")["od-tracker"]).toEqual({ enabled: false });
  });
});
