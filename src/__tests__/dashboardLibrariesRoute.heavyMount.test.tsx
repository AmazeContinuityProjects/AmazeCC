import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardLibrariesRoute } from "@/components/custom/dashboard/DashboardUtilityRoutes";
import LibrariesTab from "@/components/custom/libraries/LibrariesTab";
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

describe("DashboardLibrariesRoute (heavy real mount, no dynamic-child mock)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    document.documentElement.dataset.designSystem = "neobrutalism";
  });

  it("mounts real route + real LibrariesTab and renders gated content", () => {
    const { container } = render(
      <DashboardLibrariesRoute
        Component={LibrariesTab}
        loginToVTOP={async () => ({ cookies: [], authorizedID: "", csrf: "" })}
        onBack={() => {}}
      />,
    );
    expect(container.querySelector('[data-screen="libraries"]')).toBeTruthy();
    expect(screen.getAllByText(/Libraries/i).length).toBeGreaterThan(0);
  });

  it("hides real route content when libraries screen features are all disabled", () => {
    setFeatureDecision("catalog-search", { enabled: false }, "neobrutalism");
    setFeatureDecision("borrowed-books", { enabled: false }, "neobrutalism");
    setFeatureDecision("dues", { enabled: false }, "neobrutalism");
    const { container } = render(
      <DashboardLibrariesRoute
        Component={LibrariesTab}
        loginToVTOP={async () => ({ cookies: [], authorizedID: "", csrf: "" })}
        onBack={() => {}}
      />,
    );
    // route-level gate is screen-level fallback; when no features enabled GatedScreen renders fallback(null)
    expect(screen.queryByText("Libraries")).toBeNull();
    expect(container.querySelector('[data-screen="libraries"]')?.getAttribute("data-features") || "").toBe("");
  });
});
