import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="bus-finder">BusFinderMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardBusFinderRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import type { ComponentProps } from "react";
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

describe("DashboardBusFinderRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders transport route when enabled and hides when bus-finder feature disabled", () => {
    const props = {
      buses: [],
      transportData: null,
      transportLoading: false,
      onRefresh: vi.fn(),
      refreshing: false,
      onBack: vi.fn(),
    } satisfies ComponentProps<typeof DashboardBusFinderRoute>;
    const { rerender, container } = render(<DashboardBusFinderRoute {...props} />);
    expect(screen.getByTestId("bus-finder")).toBeTruthy();
    expect(container.querySelector('[data-screen="transport"]')?.getAttribute("data-features")).toContain("bus-finder");

    setFeatureDecision("bus-finder", { enabled: false }, "neobrutalism");
    rerender(<DashboardBusFinderRoute {...props} />);
    expect(screen.queryByText("BusFinderMock")).toBeNull();
    expect(container.querySelector('[data-screen="transport"]')?.getAttribute("data-features") || "").not.toContain(
      "bus-finder",
    );
  });
});
