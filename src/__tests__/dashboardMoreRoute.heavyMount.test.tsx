import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardMoreRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import MoreTab from "@/components/custom/more/MoreTab";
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

describe("DashboardMoreRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real MoreTab and renders gated content", () => {
    const { container } = render(
      <DashboardMoreRoute
        Component={MoreTab}
        attendanceData={{}}
        activeMoreSubTab="social"
        setActiveMoreSubTab={() => {}}
        IDs={{ VtopUsername: "demo" }}
      />,
    );
    expect(container.querySelector('[data-screen="more"]')).toBeTruthy();
    expect(screen.getByText("More")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open FFCS Planner" })).toBeTruthy();
  });

  it("hides real route content when more-hub feature is disabled", () => {
    setFeatureDecision("more-hub", { enabled: false }, "neobrutalism");
    const { container } = render(
      <DashboardMoreRoute
        Component={MoreTab}
        attendanceData={{}}
        activeMoreSubTab="social"
        setActiveMoreSubTab={() => {}}
        IDs={{ VtopUsername: "demo" }}
      />,
    );
    expect(screen.queryByText("More")).toBeNull();
    expect(container.querySelector('[data-screen="more"]')?.getAttribute("data-features") || "").not.toContain(
      "more-hub",
    );
  });
});
