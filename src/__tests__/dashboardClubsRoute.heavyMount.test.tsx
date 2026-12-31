import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardClubsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import ClubHubTab from "@/components/custom/clubs/ClubHubTab";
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

describe("DashboardClubsRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real ClubHubTab and renders gated content", () => {
    const { container } = render(<DashboardClubsRoute Component={ClubHubTab} IDs={{}} />);
    expect(container.querySelector('[data-screen="clubs"]')).toBeTruthy();
    expect(screen.getAllByText(/Clubs & Chapters/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when club-hub feature is disabled", () => {
    setFeatureDecision("club-hub", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardClubsRoute Component={ClubHubTab} IDs={{}} />);
    expect(screen.queryByText(/Clubs & Chapters/i)).toBeNull();
    expect(container.querySelector('[data-screen="clubs"]')?.getAttribute("data-features") || "").not.toContain(
      "club-hub",
    );
  });
});
