import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardPaymentsRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import PaymentsTab from "@/components/custom/PaymentsTab";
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

describe("DashboardPaymentsRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real PaymentsTab and renders gated content", () => {
    const { container } = render(
      <DashboardPaymentsRoute
        Component={PaymentsTab}
        onBack={() => {}}
        loginToVTOP={async () => ({ cookies: [], authorizedID: "", csrf: "" })}
      />,
    );
    expect(container.querySelector('[data-screen="payments"]')).toBeTruthy();
    expect(screen.getAllByText(/Payments/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when payments feature is disabled", () => {
    setFeatureDecision("payments", { enabled: false }, "neobrutalism");
    const { container } = render(
      <DashboardPaymentsRoute
        Component={PaymentsTab}
        onBack={() => {}}
        loginToVTOP={async () => ({ cookies: [], authorizedID: "", csrf: "" })}
      />,
    );
    expect(screen.queryByText(/Payments/i)).toBeNull();
    expect(container.querySelector('[data-screen="payments"]')?.getAttribute("data-features") || "").not.toContain(
      "payments",
    );
  });
});
