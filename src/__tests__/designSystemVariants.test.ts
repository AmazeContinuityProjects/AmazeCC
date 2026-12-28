import { describe, it, expect } from "vitest";
import { resolveVariant, listDesignSystems } from "@/lib/designSystem";

/**
 * The variant resolver is the seam between the design-system registry (D5) and
 * the per-system primitive class maps (D4). Pin both systems' destructive
 * classes here so a token refresh in `badge.tsx` / `button.tsx` cannot silently
 * diverge from the resolver, and so unknown lookups stay deterministic instead
 * of throwing on an undefined map entry.
 */
describe("design system variants", () => {
  it("lists the registered design systems", () => {
    const systems = listDesignSystems();
    expect(systems.map((system) => system.id)).toEqual(["classic", "neobrutalism", "minimalist"]);
  });

  it("resolves destructive badge classes for both design systems", () => {
    expect(resolveVariant("classic", "badge", "destructive")).toBe("bg-red-500 text-red-50 rounded-full");
    expect(resolveVariant("neobrutalism", "badge", "destructive")).toBe(
      "bg-coral text-danger-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
    );
  });

  it("resolves destructive button classes for both design systems", () => {
    expect(resolveVariant("classic", "button", "destructive")).toBe(
      "bg-red-500 text-red-50 hover:bg-red-500/90 focus-visible:ring-red-500/20 rounded-xl shadow-sm",
    );
    expect(resolveVariant("neobrutalism", "button", "destructive")).toBe(
      "bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press",
    );
  });

  it("resolves default badge classes per design system (UX differs)", () => {
    expect(resolveVariant("classic", "badge", "default")).toBe("bg-primary text-primary-foreground rounded-full");
    expect(resolveVariant("neobrutalism", "badge", "default")).toBe(
      "bg-primary text-primary-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
    );
  });

  it("resolves the neobrutalism ghost button", () => {
    expect(resolveVariant("neobrutalism", "button", "ghost")).toBe(
      "hover:bg-surface-hover text-text-primary rounded-[10px]",
    );
  });

  it("returns an empty string for an unknown variant name", () => {
    expect(resolveVariant("classic", "badge", "nope")).toBe("");
    expect(resolveVariant("neobrutalism", "button", "nope")).toBe("");
  });

  it("falls back to the neobrutalism map for an unknown design system id", () => {
    const bogusId = "nope" as Parameters<typeof resolveVariant>[0];
    expect(resolveVariant(bogusId, "badge", "destructive")).toBe(
      resolveVariant("neobrutalism", "badge", "destructive"),
    );
  });
});
