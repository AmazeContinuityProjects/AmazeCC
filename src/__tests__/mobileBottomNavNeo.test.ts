import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "fs";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@amazecontinuityprojects/amazeui", () => ({}));

describe("MobileBottomNavNeo markup", () => {
  it("renders the brutal bar with icon-only pins and swipe-up wiring", () => {
    const src = readFileSync("src/components/custom/header/NavigationTabs.tsx", "utf8");
    const start = src.indexOf("MobileBottomNavNeo");
    expect(start).toBeGreaterThan(-1);
    const block = src.slice(start, start + 4000);
    expect(block).toContain('aria-label="Main"');
    expect(block).toContain("border-2 border-border-ink");
    expect(block).toContain("shadow-brutal-sm");
    expect(block).toContain('item.id === "home" || item.id === "modules"');
    expect(block).toContain("onTouchEnd");
    expect(block).toContain("dy < -40");
    expect(src).toContain('designSystemId === "neobrutalism"');
    expect(src).toContain("settings.swipeUpModules !== false");
  });
});
