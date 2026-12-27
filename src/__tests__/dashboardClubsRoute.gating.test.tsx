import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="clubs-tab">ClubsTabMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardClubsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardClubsRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders clubs route when enabled and hides when club-hub feature disabled", () => {
    const props = { IDs: {}, loginToVTOP: vi.fn().mockResolvedValue(undefined), onBack: vi.fn() };
    const { rerender, container } = render(<DashboardClubsRoute {...props} />);
    expect(screen.getByTestId("clubs-tab")).toBeTruthy();
    expect(container.querySelector('[data-screen="clubs"]')?.getAttribute("data-features")).toContain("club-hub");

    setFeatureDecision("club-hub", { enabled: false }, "neobrutalism");
    rerender(<DashboardClubsRoute {...props} />);
    expect(screen.queryByText("ClubsTabMock")).toBeNull();
    expect(container.querySelector('[data-screen="clubs"]')?.getAttribute("data-features") || "").not.toContain(
      "club-hub",
    );
  });
});
