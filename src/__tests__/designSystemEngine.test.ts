import { describe, it, expect } from "vitest";
import { resolveScreen, listScreens, getScreenDefinition } from "@/lib/designSystem";

describe("design system screen engine (D8)", () => {
  it("lists screen definitions", () => {
    const screens = listScreens();
    expect(screens.length).toBeGreaterThanOrEqual(5);
    expect(screens.map((s) => s.id)).toContain("home");
    expect(screens.map((s) => s.id)).toContain("settings");
  });

  it("resolves a screen for neobrutalism with concrete primitive variants", () => {
    const screen = resolveScreen("home", "neobrutalism");
    expect(screen).not.toBeNull();
    expect(screen!.designSystem).toBe("neobrutalism");
    expect(screen!.primitives).toContain("card");
    const badge = screen!.resolvedPrimitives.find((p) => p.name === "badge");
    expect(badge?.variants.destructive).toBe(
      "bg-coral text-danger-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
    );
  });

  it("resolves the same screen for classic with classic destructive variants", () => {
    const screen = resolveScreen("home", "classic");
    const badge = screen!.resolvedPrimitives.find((p) => p.name === "badge");
    expect(badge?.variants.destructive).toBe("bg-red-500 text-red-50 rounded-full");
    const button = screen!.resolvedPrimitives.find((p) => p.name === "button");
    expect(button?.variants.destructive).toBe(
      "bg-red-500 text-red-50 hover:bg-red-500/90 focus-visible:ring-red-500/20 rounded-xl shadow-sm",
    );
  });

  it("returns null for unknown screen id", () => {
    // @ts-expect-error intentional bad id
    expect(resolveScreen("nope", "classic")).toBeNull();
  });

  it("exposes per-screen features (available in both designs)", () => {
    const settings = getScreenDefinition("settings");
    expect(settings?.features).toContain("design-system");
    expect(settings?.features).toContain("appearance");
  });
});
