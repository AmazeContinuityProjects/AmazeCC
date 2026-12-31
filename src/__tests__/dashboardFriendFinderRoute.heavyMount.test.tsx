import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
}));

import { DashboardFriendFinderRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import FriendFinderTab from "@/components/custom/friendfinder/FriendFinderTab";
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

describe("DashboardFriendFinderRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real FriendFinderTab and renders gated content", () => {
    const { container } = render(<DashboardFriendFinderRoute onBack={() => {}} Component={FriendFinderTab} />);
    expect(container.querySelector('[data-screen="friend-finder"]')).toBeTruthy();
    expect(screen.getAllByText(/Friend Finder/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when friend-finder feature is disabled", () => {
    setFeatureDecision("friend-finder", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardFriendFinderRoute onBack={() => {}} Component={FriendFinderTab} />);
    expect(screen.queryByText(/Friend Finder/i)).toBeNull();
    expect(container.querySelector('[data-screen="friend-finder"]')?.getAttribute("data-features") || "").not.toContain(
      "friend-finder",
    );
  });
});
