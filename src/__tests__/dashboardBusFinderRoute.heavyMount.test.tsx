import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardBusFinderRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import BusFinder from "@/components/custom/dayscholar/BusFinder";
import { setFeatureDecision } from "@/lib/designSystem/features";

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

describe("DashboardBusFinderRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real BusFinder and renders gated content", () => {
    const { container } = render(<DashboardBusFinderRoute Component={BusFinder} buses={[]} />);
    expect(container.querySelector('[data-screen="transport"]')).toBeTruthy();
    expect(screen.getAllByText(/Bus Routes/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when bus-finder feature is disabled", () => {
    setFeatureDecision("bus-finder", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardBusFinderRoute Component={BusFinder} buses={[]} />);
    expect(screen.queryByText(/Bus Routes/i)).toBeNull();
    expect(container.querySelector('[data-screen="transport"]')?.getAttribute("data-features") || "").not.toContain(
      "bus-finder",
    );
  });
});
