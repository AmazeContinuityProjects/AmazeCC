import { describe, expect, it } from "vitest";
import {
  createRegistry,
  defaultEngineConfig,
  isProviderCompatible,
  loadEngineConfig,
  migrateLegacyToEngineConfig,
  registerProvider,
  resolveImplementation,
  resolveProvider,
  resolveUxPattern,
  resolveVariant,
  saveEngineConfig,
} from "@/lib/ui-engine";

describe("ui-engine core (D68 foundation)", () => {
  it("migrates legacy designSystem to engine config", () => {
    const cfg = migrateLegacyToEngineConfig({ designSystem: "minimalist" });
    expect(cfg.version).toBe(1);
    expect(cfg.global.designSystem).toBe("minimalist");
  });

  it("resolves by precedence component > screen > design-system > global > fallback", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.global.providers = { button: "amazecc" };
    cfg.designSystems = { neobrutalism: { providers: { button: "radix" } } };
    cfg.screens = { home: { providers: { button: "base-ui" } } };
    cfg.components = { "home.cta": { providers: { button: "shadcn" } } };

    // DS override beats global when no screen/component override exists
    expect(resolveProvider(cfg, "button").value).toBe("radix");
    expect(resolveProvider(cfg, "button").source).toBe("design-system");
    expect(resolveProvider(cfg, "button", { screenId: "home" }).value).toBe("base-ui");
    expect(resolveProvider(cfg, "button", { screenId: "home" }).source).toBe("screen");
    expect(resolveProvider(cfg, "button", { screenId: "home", componentId: "home.cta" }).value).toBe("shadcn");
    expect(resolveProvider(cfg, "button", { screenId: "home", componentId: "home.cta" }).source).toBe("component");
  });

  it("falls back deterministically when unset", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";
    const impl = resolveImplementation(cfg, "dialog", { screenId: "settings" });
    expect(impl.value).toBe("classic.dialog");
    expect(impl.source).toBe("fallback");
    const variant = resolveVariant(cfg, "button");
    expect(variant.value).toBe("default");
    expect(variant.source).toBe("fallback");
  });

  it("resolves ux pattern slots", () => {
    const cfg = defaultEngineConfig();
    cfg.global.ux = { sidebar: "rounded" };
    cfg.screens = { home: { ux: { sidebar: "modern" } } };
    expect(resolveUxPattern(cfg, "sidebar").value).toBe("rounded");
    expect(resolveUxPattern(cfg, "sidebar", { screenId: "home" }).value).toBe("modern");
  });

  it("checks provider compatibility by contract", () => {
    const reg = createRegistry();
    registerProvider(reg, {
      id: "radix",
      label: "Radix",
      supportedContracts: ["dialog", "dropdowns", "popover"] as any,
    });
    expect(isProviderCompatible(reg, "radix", "dialog")).toBe(true);
    expect(isProviderCompatible(reg, "radix", "table")).toBe(false);
  });

  it("loads legacy keys into engine config when v1 config missing", () => {
    const mem = new Map<string, string>([
      ["designSystem", "minimalist"],
      ["designSystem.fontPreset", "geist"],
    ]);
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    } as Storage;
    const cfg = loadEngineConfig(storage);
    expect(cfg.global.designSystem).toBe("minimalist");
    expect(cfg.global.fontPreset).toBe("geist");
    saveEngineConfig({ ...cfg, global: { ...cfg.global, designSystem: "classic" } }, storage);
    expect(loadEngineConfig(storage).global.designSystem).toBe("classic");
  });

  it("supports screen-level override config shape (backward compatible)", () => {
    const cfg = migrateLegacyToEngineConfig({
      version: 1,
      global: { designSystem: "neobrutalism" },
      screens: { home: { designSystem: "minimalist", variants: { button: "soft" } } },
    });
    expect(cfg.screens?.home?.designSystem).toBe("minimalist");
    expect(cfg.screens?.home?.variants?.button).toBe("soft");
  });
});
