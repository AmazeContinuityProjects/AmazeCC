import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/dynamic", () => ({
  default: () => {
    const Mock = () => <div data-testid="student-report">StudentReportMock</div>;
    Mock.displayName = "DynamicMock";
    return Mock;
  },
}));

import { DashboardStudentReportRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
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

describe("DashboardStudentReportRoute (real exported route component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders student report route when enabled and hides when more-hub feature disabled", () => {
    const { rerender, container } = render(<DashboardStudentReportRoute />);
    expect(screen.getByTestId("student-report")).toBeTruthy();
    expect(container.querySelector('[data-screen="more"]')?.getAttribute("data-features")).toContain("more-hub");

    setFeatureDecision("more-hub", { enabled: false }, "neobrutalism");
    rerender(<DashboardStudentReportRoute />);
    expect(screen.queryByText("StudentReportMock")).toBeNull();
    expect(container.querySelector('[data-screen="more"]')?.getAttribute("data-features") || "").not.toContain(
      "more-hub",
    );
  });
});
