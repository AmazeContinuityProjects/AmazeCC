import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="libraries-tab">LibrariesTabMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardLibrariesRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardLibrariesRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders libraries route when enabled and hides when all library features disabled", () => {
    const props = { loginToVTOP: vi.fn().mockResolvedValue(undefined), onBack: vi.fn() };
    const { rerender, container } = render(<DashboardLibrariesRoute {...props} />);
    expect(screen.getByTestId("libraries-tab")).toBeTruthy();
    expect(container.querySelector('[data-screen="libraries"]')).toBeTruthy();

    setFeatureDecision("catalog-search", { enabled: false }, "neobrutalism");
    setFeatureDecision("borrowed-books", { enabled: false }, "neobrutalism");
    setFeatureDecision("dues", { enabled: false }, "neobrutalism");
    rerender(<DashboardLibrariesRoute {...props} />);
    expect(screen.queryByText("LibrariesTabMock")).toBeNull();
    expect(container.querySelector('[data-screen="libraries"]')?.getAttribute("data-features") || "").toBe("");
  });
});
