import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardStudentReportRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import StudentReportPage from "@/components/custom/reports/StudentReportPage";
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

describe("DashboardStudentReportRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real StudentReportPage and renders gated content", () => {
    const { container } = render(<DashboardStudentReportRoute Component={StudentReportPage} />);
    expect(container.querySelector('[data-screen="more"]')).toBeTruthy();
    expect(screen.getAllByText(/Student academic report/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when more-hub feature is disabled", () => {
    setFeatureDecision("more-hub", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardStudentReportRoute Component={StudentReportPage} />);
    expect(screen.queryByText(/Student academic report/i)).toBeNull();
    expect(container.querySelector('[data-screen="more"]')?.getAttribute("data-features") || "").not.toContain(
      "more-hub",
    );
  });
});
