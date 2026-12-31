import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardFeedbackRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import FeedbackReportPage from "@/components/custom/feedback/FeedbackReportPage";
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

describe("DashboardFeedbackRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real FeedbackReportPage and renders gated content", () => {
    const { container } = render(<DashboardFeedbackRoute onBack={() => {}} Component={FeedbackReportPage} />);
    expect(container.querySelector('[data-screen="feedback"]')).toBeTruthy();
    expect(screen.getByText("Feedback and Support")).toBeTruthy();
  });

  it("hides real route content when feedback feature is disabled", () => {
    setFeatureDecision("feedback", { enabled: false }, "neobrutalism");
    const { container } = render(<DashboardFeedbackRoute onBack={() => {}} Component={FeedbackReportPage} />);
    expect(screen.queryByText("Feedback and Support")).toBeNull();
    expect(container.querySelector('[data-screen="feedback"]')?.getAttribute("data-features") || "").not.toContain(
      "feedback",
    );
  });
});
