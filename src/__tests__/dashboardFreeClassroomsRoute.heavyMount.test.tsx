import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardFreeClassroomsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import FreeClassroomsTab from "@/components/custom/exams/FreeClassroomsTab";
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

describe("DashboardFreeClassroomsRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real FreeClassroomsTab and renders gated content", () => {
    const { container } = render(<DashboardFreeClassroomsRoute Component={FreeClassroomsTab} onBack={() => {}} />);
    expect(container.querySelector('[data-screen="free-classrooms"]')).toBeTruthy();
    expect(screen.getAllByText(/Free Classrooms/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when free-classrooms feature is disabled", () => {
    setFeatureDecision("free-classrooms", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardFreeClassroomsRoute Component={FreeClassroomsTab} onBack={() => {}} />);
    expect(screen.queryByText(/Free Classrooms/i)).toBeNull();
    expect(
      container.querySelector('[data-screen="free-classrooms"]')?.getAttribute("data-features") || "",
    ).not.toContain("free-classrooms");
  });
});
