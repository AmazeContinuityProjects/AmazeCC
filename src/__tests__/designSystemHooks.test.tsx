import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFeatureDecisions, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { setFeatureDecision } from "@/lib/designSystem";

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

describe("useFeatureDecisions (mounted)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("returns a stable snapshot and updates on decision change", () => {
    const { result } = renderHook(() => useFeatureDecisions());
    const first = result.current;
    // same reference when nothing changed (regression for useSyncExternalStore loop)
    expect(result.current).toBe(first);

    act(() => {
      setFeatureDecision("od-tracker", { enabled: false });
      window.dispatchEvent(new Event("design-system:features"));
    });

    expect(result.current).not.toBe(first);
    expect(result.current["od-tracker"]).toEqual({ enabled: false });
  });

  it("useResolvedScreen reflects feature decisions for attendance", () => {
    const { result } = renderHook(() => useResolvedScreen("attendance"));
    expect(result.current?.enabledFeatures).toContain("od-tracker");

    act(() => {
      setFeatureDecision("od-tracker", { enabled: false });
      window.dispatchEvent(new Event("design-system:features"));
    });

    expect(result.current?.enabledFeatures).not.toContain("od-tracker");
    expect(result.current?.features).toContain("od-tracker");
  });
});
