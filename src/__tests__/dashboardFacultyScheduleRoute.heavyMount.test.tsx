import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardFacultyScheduleRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import FacultyScheduleTab from "@/components/custom/exams/FacultyScheduleTab";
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

describe("DashboardFacultyScheduleRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real FacultyScheduleTab and renders gated content", () => {
    const { container } = render(<DashboardFacultyScheduleRoute Component={FacultyScheduleTab} onBack={() => {}} />);
    expect(container.querySelector('[data-screen="faculty-schedule"]')).toBeTruthy();
    expect(screen.getAllByText(/Faculty Schedule/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when faculty-schedule feature is disabled", () => {
    setFeatureDecision("faculty-schedule", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardFacultyScheduleRoute Component={FacultyScheduleTab} onBack={() => {}} />);
    expect(screen.queryByText(/Faculty Schedule/i)).toBeNull();
    expect(
      container.querySelector('[data-screen="faculty-schedule"]')?.getAttribute("data-features") || "",
    ).not.toContain("faculty-schedule");
  });
});
