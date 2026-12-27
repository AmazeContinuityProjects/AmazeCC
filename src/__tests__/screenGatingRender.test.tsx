import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { setFeatureDecision } from "@/lib/designSystem/features";
import { resolveScreen } from "@/lib/designSystem";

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

function Gated({ screenId, feature, label }: { screenId: any; feature: string; label: string }) {
  const screen = useResolvedScreen(screenId);
  const enabled = screen?.enabledFeatures.includes(feature) ?? true;
  return (
    <ScreenFrame screenId={screenId}>
      {enabled ? <div>{label}</div> : <div data-testid="fallback">disabled</div>}
    </ScreenFrame>
  );
}

describe("screen gating (mounted render)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("renders content when feature enabled and hides when disabled (per-DS)", () => {
    const { rerender } = render(<Gated screenId="payments" feature="payments" label="PaymentsContent" />);
    expect(screen.getByText("PaymentsContent")).toBeTruthy();

    setFeatureDecision("payments", { enabled: false }, "neobrutalism");
    rerender(<Gated screenId="payments" feature="payments" label="PaymentsContent" />);
    expect(screen.queryByText("PaymentsContent")).toBeNull();
    expect(screen.getByTestId("fallback")).toBeTruthy();
  });

  it("keeps feature enabled for other design system when disabled for one", () => {
    // disable for classic only
    setFeatureDecision("bus-finder", { enabled: false }, "classic");
    // current DS is neobrutalism
    render(<Gated screenId="transport" feature="bus-finder" label="BusFinder" />);
    expect(screen.getByText("BusFinder")).toBeTruthy();

    // but resolveScreen shows classic disabled
    const classic = resolveScreen("transport", "classic", { "bus-finder": { enabled: false } });
    expect(classic?.enabledFeatures).not.toContain("bus-finder");
  });

  it("gates newly refactored utility screens by their feature", () => {
    const cases = [
      ["community", "community-feed"],
      ["free-classrooms", "free-classrooms"],
      ["faculty-schedule", "faculty-schedule"],
      ["friend-finder", "friend-finder"],
      ["paper-scanner", "paper-scanner"],
      ["more", "more-hub"],
      ["about", "about"],
      ["feedback", "feedback"],
      ["cabshare", "cabshare"],
    ] as const;

    for (const [screenId, feature] of cases) {
      const enabled = resolveScreen(screenId, "neobrutalism");
      expect(enabled?.enabledFeatures).toContain(feature);
      const disabled = resolveScreen(screenId, "classic", { [feature]: { enabled: false } });
      expect(disabled?.enabledFeatures).not.toContain(feature);
    }
  });
});
