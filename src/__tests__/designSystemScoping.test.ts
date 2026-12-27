import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const brandCss = readFileSync(resolve(process.cwd(), "src/app/brand.css"), "utf8");
const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");

describe("design system scoping (D7)", () => {
  it("scopes brand root token blocks to not([data-design-system=classic])", () => {
    expect(brandCss).toContain(':root:not([data-design-system="classic"]) {');
    expect(brandCss).toContain('.dark:not([data-design-system="classic"]) {');
    expect(brandCss).toContain('.dark.night:not([data-design-system="classic"]) {');
  });

  it("does not leave unscoped root/dark selectors behind", () => {
    // No plain :root { or .dark { / .dark.night { selectors outside @theme remain.
    const unscoped = brandCss.split("\n").filter((line) => {
      const t = line.trim();
      if (t === ":root {" || t === ".dark {" || t === ".dark.night {") return true;
      return false;
    });
    expect(unscoped).toEqual([]);
  });

  it("keeps @theme tokens global (not scoped to design system)", () => {
    expect(brandCss).toMatch(/@theme\s*\{/);
    expect(brandCss).toMatch(/@theme inline\s*\{/);
    // The first @theme block must not contain a data-design-system scope.
    const firstTheme = brandCss.slice(brandCss.indexOf("@theme"), brandCss.indexOf("@theme inline"));
    expect(firstTheme).not.toContain("data-design-system");
  });

  it("bootstraps the saved design system before paint", () => {
    expect(layout).toContain('id="amaze-design-system-early"');
    expect(layout).toContain('localStorage.getItem("designSystem")');
    expect(layout).toContain("document.documentElement.dataset.designSystem=ds");
  });
});
