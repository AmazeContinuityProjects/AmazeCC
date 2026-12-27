import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardEventsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import EventHubTab from "@/components/custom/events/EventHubTab";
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

describe("DashboardEventsRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real EventHubTab and renders gated content", () => {
    const { container } = render(
      <DashboardEventsRoute
        Component={EventHubTab}
        IDs={{}}
        registeredEvents={[]}
        setRegisteredEvents={() => {}}
        setIsSubpageOpen={() => {}}
      />,
    );
    expect(container.querySelector('[data-screen="events"]')).toBeTruthy();
    expect(screen.getAllByText(/Event Hub/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when event-list feature is disabled", () => {
    setFeatureDecision("event-list", { enabled: false }, "neobrutalism");
    const { container } = render(
      <DashboardEventsRoute
        Component={EventHubTab}
        IDs={{}}
        registeredEvents={[]}
        setRegisteredEvents={() => {}}
        setIsSubpageOpen={() => {}}
      />,
    );
    expect(screen.queryByText(/Event Hub/i)).toBeNull();
    expect(container.querySelector('[data-screen="events"]')?.getAttribute("data-features") || "").not.toContain(
      "event-list",
    );
  });
});
