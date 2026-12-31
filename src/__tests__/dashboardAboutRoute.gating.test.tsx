import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = (props: any) => <div data-testid="about-tab">AboutTabMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardAboutRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardAboutRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders about route when enabled and hides when about feature disabled", () => {
    const { rerender, container } = render(<DashboardAboutRoute />);
    expect(screen.getByTestId("about-tab")).toBeTruthy();
    expect(container.querySelector('[data-screen="about"]')?.getAttribute("data-features")).toContain("about");

    setFeatureDecision("about", { enabled: false }, "neobrutalism");
    rerender(<DashboardAboutRoute />);
    expect(screen.queryByText("AboutTabMock")).toBeNull();
    expect(container.querySelector('[data-screen="about"]')?.getAttribute("data-features") || "").not.toContain(
      "about",
    );
  });
});
