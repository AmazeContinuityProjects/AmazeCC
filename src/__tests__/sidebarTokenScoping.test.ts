import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const brandCss = readFileSync(resolve(process.cwd(), "src/app/brand.css"), "utf8");

describe("sidebar token scoping (D75)", () => {
  it("does not leave unscoped .brand-sidebar override blocks", () => {
    // No unscoped base/dark selectors for the teal sidebar panel.
    expect(brandCss).not.toMatch(/(^|\n)\s*\.brand-sidebar\s*\{/);
    expect(brandCss).not.toMatch(/(^|\n)\s*\.dark\s+\.brand-sidebar\s*\{/);
  });

  it("scopes the teal sidebar panel to neobrutalism only", () => {
    expect(brandCss).toContain('[data-design-system="neobrutalism"] .brand-sidebar {');
    expect(brandCss).toContain('.dark[data-design-system="neobrutalism"] .brand-sidebar {');
  });

  it("keeps a neobrutalism-scoped night (midnight) sidebar variant", () => {
    expect(brandCss).toMatch(/\.dark\.night[^\n{]*\[data-design-system="neobrutalism"\][^\n{]*\.brand-sidebar\s*\{/);
  });

  it("keeps every .brand-sidebar selector scoped to neobrutalism", () => {
    const selectorLines = brandCss
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.includes(".brand-sidebar") && line.endsWith("{"));
    expect(selectorLines.length).toBeGreaterThan(0);
    for (const line of selectorLines) {
      expect(line).toContain('[data-design-system="neobrutalism"]');
    }
  });
});
