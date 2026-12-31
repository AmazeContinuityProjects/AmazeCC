import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="faculty-schedule">FacultyScheduleMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardFacultyScheduleRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardFacultyScheduleRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders faculty schedule route when enabled and hides when feature disabled", () => {
    const props = { onBack: vi.fn(), handleReloadRequest: vi.fn().mockResolvedValue(undefined) };
    const { rerender, container } = render(<DashboardFacultyScheduleRoute {...props} />);
    expect(screen.getByTestId("faculty-schedule")).toBeTruthy();
    expect(container.querySelector('[data-screen="faculty-schedule"]')?.getAttribute("data-features")).toContain(
      "faculty-schedule",
    );

    setFeatureDecision("faculty-schedule", { enabled: false }, "neobrutalism");
    rerender(<DashboardFacultyScheduleRoute {...props} />);
    expect(screen.queryByText("FacultyScheduleMock")).toBeNull();
    expect(
      container.querySelector('[data-screen="faculty-schedule"]')?.getAttribute("data-features") || "",
    ).not.toContain("faculty-schedule");
  });
});
