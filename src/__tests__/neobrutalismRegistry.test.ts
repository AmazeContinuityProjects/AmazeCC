import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Hybrid contract: neobrutalism.dev structural alignment on top of the
 * Anas brand palette. The registry's canonical shadow is a 4px hard offset;
 * --main/--border/--shadow/--ring aliases map onto brand tokens so registry
 * components render correctly without changing the palette. The shared
 * Button uses CVA variants with 2px ink borders and the canonical shadow.
 */
describe("neobrutalism registry alignment", () => {
  it("declares the canonical 4px --shadow and registry aliases", () => {
    const css = readFileSync("src/app/brand.css", "utf8");
    expect(css).toContain("--shadow: 4px 4px 0 0 var(--shadow-ink);");
    expect(css).toContain("--main: var(--primary);");
    expect(css).toContain("--border: var(--border-ink);");
    expect(css).toContain("--secondary-background: var(--surface-secondary);");
  });

  it("uses CVA variants with 2px ink borders and canonical shadow", () => {
    const src = readFileSync("src/components/custom/shared/Button.tsx", "utf8");
    expect(src).toContain('from "class-variance-authority"');
    expect(src).toContain("const buttonVariants = cva(");
    expect(src).toContain("border-2 border-border-ink");
    expect(src).toContain('"bg-primary text-primary-foreground shadow brutal-press"');
  });

  it("registers the neobrutalism.dev registry in components.json", () => {
    const config = JSON.parse(readFileSync("components.json", "utf8"));
    expect(config.registries["@neobrutalism"]).toBe("https://neobrutalism.dev/r/{name}.json");
  });
});
