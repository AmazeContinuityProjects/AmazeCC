import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import StatusPanel from "@/components/custom/status/StatusPanel";
import { resolveScreen } from "@/lib/designSystem";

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

describe("StatusPanel (redesign extra, both design systems)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("renders status info (design system, build, feature count)", () => {
    render(<StatusPanel />);
    expect(screen.getByText("Status")).toBeTruthy();
    expect(screen.getByText("Design system")).toBeTruthy();
    expect(screen.getByText("Features enabled")).toBeTruthy();
  });

  it("settings screen includes status-page feature and can gate it", () => {
    const enabled = resolveScreen("settings", "neobrutalism");
    expect(enabled?.features).toContain("status-page");
    expect(enabled?.enabledFeatures).toContain("status-page");
    const disabled = resolveScreen("settings", "classic", { "status-page": { enabled: false } });
    expect(disabled?.enabledFeatures).not.toContain("status-page");
  });
});
