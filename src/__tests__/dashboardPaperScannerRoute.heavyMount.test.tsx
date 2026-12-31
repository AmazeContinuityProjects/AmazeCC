import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardPaperScannerRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import PaperScannerPage from "@/components/custom/tools/scanner/PaperScannerPage";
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

describe("DashboardPaperScannerRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real PaperScannerPage and renders gated content", () => {
    const { container } = render(<DashboardPaperScannerRoute onBack={() => {}} Component={PaperScannerPage} />);
    expect(container.querySelector('[data-screen="paper-scanner"]')).toBeTruthy();
    expect(screen.getAllByText(/Paper Scanner/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when paper-scanner feature is disabled", () => {
    setFeatureDecision("paper-scanner", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardPaperScannerRoute onBack={() => {}} Component={PaperScannerPage} />);
    expect(screen.queryByText(/Paper Scanner/i)).toBeNull();
    expect(container.querySelector('[data-screen="paper-scanner"]')?.getAttribute("data-features") || "").not.toContain(
      "paper-scanner",
    );
  });
});
