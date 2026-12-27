import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="community">CommunityMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardCommunityRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardCommunityRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders community route when enabled and hides when feature disabled", () => {
    const props = { IDs: {}, loginToVTOP: vi.fn().mockResolvedValue(undefined), onBack: vi.fn() };
    const { rerender, container } = render(<DashboardCommunityRoute {...props} />);
    expect(screen.getByTestId("community")).toBeTruthy();
    expect(container.querySelector('[data-screen="community"]')?.getAttribute("data-features")).toContain(
      "community-feed",
    );

    setFeatureDecision("community-feed", { enabled: false }, "neobrutalism");
    rerender(<DashboardCommunityRoute {...props} />);
    expect(screen.queryByText("CommunityMock")).toBeNull();
    expect(container.querySelector('[data-screen="community"]')?.getAttribute("data-features") || "").not.toContain(
      "community-feed",
    );
  });
});
