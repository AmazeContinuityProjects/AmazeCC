import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="paper-scanner">PaperScannerMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardPaperScannerRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardPaperScannerRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders paper scanner route when enabled and hides when feature disabled", () => {
    const onBack = vi.fn();
    const { rerender, container } = render(<DashboardPaperScannerRoute onBack={onBack} />);
    expect(screen.getByTestId("paper-scanner")).toBeTruthy();
    expect(container.querySelector('[data-screen="paper-scanner"]')?.getAttribute("data-features")).toContain(
      "paper-scanner",
    );

    setFeatureDecision("paper-scanner", { enabled: false }, "neobrutalism");
    rerender(<DashboardPaperScannerRoute onBack={onBack} />);
    expect(screen.queryByText("PaperScannerMock")).toBeNull();
    expect(container.querySelector('[data-screen="paper-scanner"]')?.getAttribute("data-features") || "").not.toContain(
      "paper-scanner",
    );
  });
});
