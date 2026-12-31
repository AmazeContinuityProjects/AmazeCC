import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardCabShareRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import CabShareTab from "@/components/custom/hostel/CabShare/CabShareTab";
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

describe("DashboardCabShareRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real CabShareTab and renders gated content", () => {
    const { container } = render(<DashboardCabShareRoute onBack={() => {}} Component={CabShareTab} />);
    expect(container.querySelector('[data-screen="cabshare"]')).toBeTruthy();
    expect(screen.getAllByText(/Cab Share/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when cabshare feature is disabled", () => {
    setFeatureDecision("cabshare", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardCabShareRoute onBack={() => {}} Component={CabShareTab} />);
    expect(screen.queryByText(/Cab Share/i)).toBeNull();
    expect(container.querySelector('[data-screen="cabshare"]')?.getAttribute("data-features") || "").not.toContain(
      "cabshare",
    );
  });
});
