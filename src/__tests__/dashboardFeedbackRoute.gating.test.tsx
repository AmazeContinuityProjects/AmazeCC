import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = (props: any) => <div data-testid="feedback-tab">FeedbackTabMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardFeedbackRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardFeedbackRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders feedback route when enabled and hides when feedback feature disabled", () => {
    const onBack = vi.fn();
    const { rerender, container } = render(<DashboardFeedbackRoute onBack={onBack} />);
    expect(screen.getByTestId("feedback-tab")).toBeTruthy();
    expect(container.querySelector('[data-screen="feedback"]')?.getAttribute("data-features")).toContain("feedback");

    setFeatureDecision("feedback", { enabled: false }, "neobrutalism");
    rerender(<DashboardFeedbackRoute onBack={onBack} />);
    expect(screen.queryByText("FeedbackTabMock")).toBeNull();
    expect(container.querySelector('[data-screen="feedback"]')?.getAttribute("data-features") || "").not.toContain(
      "feedback",
    );
  });
});
