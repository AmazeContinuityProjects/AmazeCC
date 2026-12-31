import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="cabshare">CabShareMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardCabShareRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardCabShareRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders cabshare route when enabled and hides when feature disabled", () => {
    const { rerender, container } = render(<DashboardCabShareRoute onBack={vi.fn()} />);
    expect(screen.getByTestId("cabshare")).toBeTruthy();
    expect(container.querySelector('[data-screen="cabshare"]')?.getAttribute("data-features")).toContain("cabshare");

    setFeatureDecision("cabshare", { enabled: false }, "neobrutalism");
    rerender(<DashboardCabShareRoute onBack={vi.fn()} />);
    expect(screen.queryByText("CabShareMock")).toBeNull();
    expect(container.querySelector('[data-screen="cabshare"]')?.getAttribute("data-features") || "").not.toContain(
      "cabshare",
    );
  });
});
