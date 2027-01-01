import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import FFCSPageView from "../app/ffcs/FFCSPageView";

// The planner tab calls `useRouter().replace(...)`; no app router is mounted in
// this environment, so supply one.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));

function setLayoutMode(mode?: "guided" | "modern") {
  const values = new Map<string, string>();
  if (mode) values.set("ffcs_layout_mode", mode);
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
      clear: () => values.clear(),
    },
  });
}

describe("FFCSPageView", () => {
  it("renders AmazeCC brand and Login to AmazeCC, with non-sticky header and no back button", async () => {
    setLayoutMode("guided");
    const { container } = render(<FFCSPageView />);

    // The planner tab is a deferred chunk; wait for it to mount so its
    // layout-mode callback has revealed the nav these assertions walk.
    // (Importing the tab's module graph takes seconds under vitest, hence
    // the explicit timeout — same convention as the ffcsTab tests.)
    // Neobrutalism (default) renders the Neo tab, which has no home link in
    // its banner — wait for its "FFCS Planner" title instead.
    await waitFor(
      () =>
        expect(
          screen.queryAllByRole("link", { name: /AmazeCC/i }).length + screen.queryAllByText("FFCS Planner").length,
        ).toBeGreaterThan(0),
      { timeout: 30_000 },
    );

    // 1. Should NOT show "Back to AmazeCC Home" or "VTOP Login"
    expect(screen.queryByText(/Back to AmazeCC Home/i)).toBeNull();
    expect(screen.queryByText(/VTOP Login/i)).toBeNull();

    // 2. Should show "AmazeCC" brand link without presenting FFCS as an app.
    // The top nav is `hidden` in modern mode (the planner reports "modern"
    // on mount), so look in the DOM rather than via role queries.
    const amazeccLinks = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href="/"]'));
    expect(amazeccLinks.length).toBeGreaterThan(0);
    expect(amazeccLinks.some((el) => el.textContent?.includes("AmazeCC"))).toBe(true);
    expect(screen.queryByText("App")).toBeNull();

    // 3. Should show "Login to AmazeCC"
    expect(screen.getByText("Login to AmazeCC")).toBeDefined();

    // 4. Header nav should not be sticky
    const nav = container.querySelector("nav");
    expect(nav).toBeDefined();
    expect(nav?.className).not.toContain("sticky");
    // Heavy module graph — same convention as the ffcsTab tests.
  }, 30_000);

  it("does not offer a separate FFCS app install action", () => {
    setLayoutMode("guided");
    render(<FFCSPageView />);
    expect(screen.queryByRole("button", { name: /Install App/i })).toBeNull();
  }, 30_000);

  it("defaults to Modern on mobile when no planner layout has been saved", () => {
    setLayoutMode();
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      const { container } = render(<FFCSPageView />);
      expect(container.querySelector("nav")?.hasAttribute("hidden")).toBe(true);
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: originalWidth,
      });
    }
  }, 30_000);

  // Neobrutalism is the default, so this test renders FFCSTimetableTabNeo.
  // Anas's tab drops the merged-header home link / split wordmark in favor of
  // its own FFCS Planner banner; the classic tab keeps the merged header.
  // Assert the banner either way, plus the merged header only for classic.
  it("combines the page headers in Modern mode", async () => {
    setLayoutMode("modern");
    const { container } = render(<FFCSPageView />);

    // The planner banner lives in the deferred chunk, so wait for it.
    await screen.findByText("FFCS Planner", undefined, { timeout: 30_000 });

    const main = container.querySelector("main");
    expect(main?.className).toContain("w-full");
    expect(main?.className).not.toContain("max-w-7xl");
    expect(main?.className).toContain("sm:px-6");

    const topNav = container.querySelector("nav");
    expect(topNav?.hasAttribute("hidden")).toBe(true);

    const homeLink = screen.queryByRole("link", { name: "AmazeCC home" });
    if (homeLink) {
      expect(homeLink.querySelector("img")?.getAttribute("src")).toContain("/favicon/favicon.svg");
      expect(screen.getByText("Amaze")).toBeDefined();
      expect(screen.getByText("CC")).toBeDefined();
    }
  }, 30_000);
});
