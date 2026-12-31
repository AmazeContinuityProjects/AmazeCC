import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="friend-finder">FriendFinderMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardFriendFinderRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardFriendFinderRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders friend finder route when enabled and hides when feature disabled", () => {
    const onBack = vi.fn();
    const { rerender, container } = render(<DashboardFriendFinderRoute onBack={onBack} />);
    expect(screen.getByTestId("friend-finder")).toBeTruthy();
    expect(container.querySelector('[data-screen="friend-finder"]')?.getAttribute("data-features")).toContain(
      "friend-finder",
    );

    setFeatureDecision("friend-finder", { enabled: false }, "neobrutalism");
    rerender(<DashboardFriendFinderRoute onBack={onBack} />);
    expect(screen.queryByText("FriendFinderMock")).toBeNull();
    expect(container.querySelector('[data-screen="friend-finder"]')?.getAttribute("data-features") || "").not.toContain(
      "friend-finder",
    );
  });
});
