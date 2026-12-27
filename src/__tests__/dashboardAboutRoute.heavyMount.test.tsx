import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardAboutRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import AboutTab from "@/components/custom/AboutTab";
import { DashboardNavigatorProvider } from "@/components/custom/dashboard/DashboardNavigator";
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

describe("DashboardAboutRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real AboutTab and renders gated content", () => {
    const { container } = render(
      <DashboardNavigatorProvider>
        <DashboardAboutRoute Component={AboutTab} />
      </DashboardNavigatorProvider>,
    );
    expect(container.querySelector('[data-screen="about"]')).toBeTruthy();
    expect(screen.getByText("About & Resources")).toBeTruthy();
  });

  it("hides real route content when about feature is disabled", () => {
    setFeatureDecision("about", { enabled: false }, "neobrutalism");
    const { container } = render(
      <DashboardNavigatorProvider>
        <DashboardAboutRoute Component={AboutTab} />
      </DashboardNavigatorProvider>,
    );
    expect(screen.queryByText("About & Resources")).toBeNull();
    expect(container.querySelector('[data-screen="about"]')?.getAttribute("data-features") || "").not.toContain(
      "about",
    );
  });
});
