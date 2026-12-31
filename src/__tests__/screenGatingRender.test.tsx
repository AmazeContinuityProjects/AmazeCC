import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { GatedScreen } from "@/lib/designSystem/GatedScreen";
import { setFeatureDecision } from "@/lib/designSystem/features";
import { resolveScreen } from "@/lib/designSystem";
import type { ScreenId } from "@/lib/designSystem/screens";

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

function Gated({ screenId, feature, label }: { screenId: ScreenId; feature: string; label: string }) {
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
    document.documentElement.dataset.designSystem = "classic";
  });

  it("renders content when feature enabled and hides when disabled (per-DS)", () => {
    const { rerender } = render(<Gated screenId="payments" feature="payments" label="PaymentsContent" />);
    expect(screen.getByText("PaymentsContent")).toBeTruthy();

    setFeatureDecision("payments", { enabled: false }, "classic");
    rerender(<Gated screenId="payments" feature="payments" label="PaymentsContent" />);
    expect(screen.queryByText("PaymentsContent")).toBeNull();
    expect(screen.getByTestId("fallback")).toBeTruthy();
  });

  it("keeps feature enabled for other design system when disabled for one", () => {
    // disable for neobrutalism only
    setFeatureDecision("bus-finder", { enabled: false }, "neobrutalism");
    // current DS is classic
    render(<Gated screenId="transport" feature="bus-finder" label="BusFinder" />);
    expect(screen.getByText("BusFinder")).toBeTruthy();

    // but resolveScreen shows neobrutalism disabled
    const neo = resolveScreen("transport", "neobrutalism", { "bus-finder": { enabled: false } });
    expect(neo?.enabledFeatures).not.toContain("bus-finder");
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

  it("GatedScreen (real exported route wrapper) renders fallback when route feature disabled", () => {
    const { rerender, container } = render(
      <GatedScreen
        screenId="feedback"
        featureId="feedback"
        fallback={<div data-testid="fb-fallback">Feedback disabled</div>}
      >
        <div>FeedbackRoute</div>
      </GatedScreen>,
    );

    expect(screen.getByText("FeedbackRoute")).toBeTruthy();
    const frame = container.querySelector('[data-screen="feedback"]') as HTMLElement;
    expect(frame.getAttribute("data-features")).toContain("feedback");

    setFeatureDecision("feedback", { enabled: false }, "classic");
    rerender(
      <GatedScreen
        screenId="feedback"
        featureId="feedback"
        fallback={<div data-testid="fb-fallback">Feedback disabled</div>}
      >
        <div>FeedbackRoute</div>
      </GatedScreen>,
    );

    expect(screen.queryByText("FeedbackRoute")).toBeNull();
    expect(screen.getByTestId("fb-fallback")).toBeTruthy();
    expect(container.querySelector('[data-screen="feedback"]')?.getAttribute("data-features") || "").not.toContain(
      "feedback",
    );
  });

  it("route-level fallback harness renders via ScreenFrame+useResolvedScreen when feature disabled (mounted)", () => {
    function RouteLike() {
      const resolved = useResolvedScreen("payments");
      const enabled = resolved?.enabledFeatures.includes("payments") ?? true;
      return (
        <ScreenFrame screenId="payments">
          {enabled ? <div>PaymentsRoute</div> : <div data-testid="route-fallback">Route unavailable</div>}
        </ScreenFrame>
      );
    }

    const { rerender, container } = render(<RouteLike />);
    expect(screen.getByText("PaymentsRoute")).toBeTruthy();
    const frame = container.querySelector('[data-screen="payments"]') as HTMLElement;
    expect(frame).toBeTruthy();
    expect(frame.getAttribute("data-design-system")).toBe("classic");
    expect(frame.getAttribute("data-features")).toContain("payments");

    setFeatureDecision("payments", { enabled: false }, "classic");
    rerender(<RouteLike />);
    expect(screen.queryByText("PaymentsRoute")).toBeNull();
    expect(screen.getByTestId("route-fallback")).toBeTruthy();
    const frameAfter = container.querySelector('[data-screen="payments"]') as HTMLElement;
    expect(frameAfter.getAttribute("data-features") || "").not.toContain("payments");
  });

  it("gates libraries catalog-search and dues sub-features (mounted)", () => {
    function LibrariesGated() {
      const screen = useResolvedScreen("libraries");
      const catalog = screen?.enabledFeatures.includes("catalog-search") ?? true;
      const dues = screen?.enabledFeatures.includes("dues") ?? true;
      return (
        <ScreenFrame screenId="libraries">
          {catalog ? <div>Catalog</div> : null}
          {dues ? <div>Dues</div> : null}
        </ScreenFrame>
      );
    }

    const { rerender } = render(<LibrariesGated />);
    expect(screen.getByText("Catalog")).toBeTruthy();
    expect(screen.getByText("Dues")).toBeTruthy();

    setFeatureDecision("catalog-search", { enabled: false }, "classic");
    setFeatureDecision("dues", { enabled: false }, "classic");
    rerender(<LibrariesGated />);
    expect(screen.queryByText("Catalog")).toBeNull();
    expect(screen.queryByText("Dues")).toBeNull();
  });
});
