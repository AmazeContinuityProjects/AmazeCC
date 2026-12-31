import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="payments">PaymentsMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardPaymentsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardPaymentsRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders payments route when enabled and hides when feature disabled", () => {
    const props = { loginToVTOP: vi.fn().mockResolvedValue(undefined), onBack: vi.fn() };
    const { rerender, container } = render(<DashboardPaymentsRoute {...props} />);
    expect(screen.getByTestId("payments")).toBeTruthy();
    expect(container.querySelector('[data-screen="payments"]')?.getAttribute("data-features")).toContain("payments");

    setFeatureDecision("payments", { enabled: false }, "neobrutalism");
    rerender(<DashboardPaymentsRoute {...props} />);
    expect(screen.queryByText("PaymentsMock")).toBeNull();
    expect(container.querySelector('[data-screen="payments"]')?.getAttribute("data-features") || "").not.toContain(
      "payments",
    );
  });
});
