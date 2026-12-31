import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

const brandCss = readFileSync(resolve(process.cwd(), "src/app/brand.css"), "utf8");
const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
const earlyDesignSystemScript = layout.match(/id="amaze-design-system-early"[\s\S]*?__html: `([\s\S]*?)`,\s*\}\}/)?.[1];

function applyEarlyDesignSystem(storage: Record<string, string>) {
  if (!earlyDesignSystemScript) throw new Error("Early design-system script not found");
  const document = { documentElement: { dataset: {} as Record<string, string> } };
  runInNewContext(earlyDesignSystemScript, {
    localStorage: { getItem: (key: string) => storage[key] ?? null },
    document,
  });
  return document.documentElement.dataset.designSystem;
}

describe("design system scoping (D7)", () => {
  it("scopes brand root token blocks to neobrutalism only (not the classic residual)", () => {
    // Neobrutalism owns its tokens explicitly; classic and minimalist keep
    // their own blocks. The old :not([data-design-system="classic"]) residual
    // leaked neobrutalism values into UniCC.
    expect(brandCss).toContain(':root[data-design-system="neobrutalism"] {');
    expect(brandCss).toContain('.dark[data-design-system="neobrutalism"] {');
    expect(brandCss).toContain('.dark.night[data-design-system="neobrutalism"] {');
    expect(brandCss).not.toContain(':not([data-design-system="classic"])');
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

  it("keeps @theme tokens global, but scopes the accent-scale remap to neobrutalism", () => {
    expect(brandCss).toMatch(/@theme\s*\{/);
    // `@theme inline` cannot be attribute-scoped, so the indigo/blue/sky/
    // violet/purple -> brand-teal remap lives on the neobrutalism root instead.
    expect(brandCss).toMatch(/:root\[data-design-system="neobrutalism"\]\s*\{[^}]*--color-indigo-600/s);
    // The first @theme block must not contain a data-design-system scope.
    const firstTheme = brandCss.slice(brandCss.indexOf("@theme"), brandCss.indexOf(":root[data-design-system"));
    expect(firstTheme).not.toContain("data-design-system");
  });

  it("bootstraps every registered design system before paint", () => {
    expect(layout).toContain('id="amaze-design-system-early"');
    expect(layout).toContain('localStorage.getItem("designSystem")');
    expect(layout).toContain("document.documentElement.dataset.designSystem=ds");

    for (const designSystem of ["classic", "neobrutalism", "minimalist"]) {
      expect(applyEarlyDesignSystem({ designSystem })).toBe(designSystem);
    }
  });

  it("falls back to the canonical engine config only when no valid legacy choice exists", () => {
    const config = JSON.stringify({ version: 1, global: { designSystem: "minimalist" } });

    expect(applyEarlyDesignSystem({ "uiEngine.config.v1": config })).toBe("minimalist");
    expect(applyEarlyDesignSystem({ designSystem: "classic", "uiEngine.config.v1": config })).toBe("classic");
    expect(applyEarlyDesignSystem({})).toBeUndefined();
  });

  it("accepts runtime-registered custom design-system ids by format", () => {
    expect(applyEarlyDesignSystem({ designSystem: "aurora" })).toBe("aurora");
    const config = JSON.stringify({ version: 1, global: { designSystem: "aurora" } });
    expect(applyEarlyDesignSystem({ "uiEngine.config.v1": config })).toBe("aurora");
  });
});
