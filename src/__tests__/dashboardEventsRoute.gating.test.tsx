import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="events-tab">EventsTabMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardEventsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardEventsRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders events route when enabled and hides when event-list feature disabled", () => {
    const props = {
      IDs: {},
      onBack: vi.fn(),
      setIsSubpageOpen: vi.fn(),
      registeredEvents: [],
      setRegisteredEvents: vi.fn(),
    };
    const { rerender, container } = render(<DashboardEventsRoute {...props} />);
    expect(screen.getByTestId("events-tab")).toBeTruthy();
    expect(container.querySelector('[data-screen="events"]')?.getAttribute("data-features")).toContain("event-list");

    setFeatureDecision("event-list", { enabled: false }, "neobrutalism");
    rerender(<DashboardEventsRoute {...props} />);
    expect(screen.queryByText("EventsTabMock")).toBeNull();
    expect(container.querySelector('[data-screen="events"]')?.getAttribute("data-features") || "").not.toContain(
      "event-list",
    );
  });
});
