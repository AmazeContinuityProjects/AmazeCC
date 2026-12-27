import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardCommunityRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import CommunityFeed from "@/components/custom/clubs/CommunityFeed";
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

describe("DashboardCommunityRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real CommunityFeed and renders gated content", () => {
    const { container } = render(<DashboardCommunityRoute Component={CommunityFeed} IDs={{}} />);
    expect(container.querySelector('[data-screen="community"]')).toBeTruthy();
    expect(screen.getAllByText(/Community Feed/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when community-feed feature is disabled", () => {
    setFeatureDecision("community-feed", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardCommunityRoute Component={CommunityFeed} IDs={{}} />);
    expect(screen.queryByText(/Community Feed/i)).toBeNull();
    expect(container.querySelector('[data-screen="community"]')?.getAttribute("data-features") || "").not.toContain(
      "community-feed",
    );
  });
});
