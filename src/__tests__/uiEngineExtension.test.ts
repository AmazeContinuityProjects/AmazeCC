import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG_STORAGE_KEY,
  createDefaultUiEngineRegistry,
  defaultEngineConfig,
  defaultUiEngineRegistry,
  isProviderCompatible,
  registerComponentImplementation,
  registerDesignSystem,
  registerProvider,
  registerUxPattern,
  resolveImplementation,
  resolveProvider,
  resolveUxPattern,
  saveEngineConfig,
} from "@/lib/ui-engine";
import type { EngineConfigV1 } from "@/lib/ui-engine";

function createExtendedRegistry() {
  const reg = createDefaultUiEngineRegistry();

  registerDesignSystem(reg, {
    id: "aurora",
    label: "Aurora",
    defaultProviders: { button: "acme", badge: "acme" },
    defaultUx: { dialog: "dialog.aurora" },
  });
  registerProvider(reg, {
    id: "acme",
    label: "Acme UI",
    supportedContracts: ["button", "badge"],
  });
  registerComponentImplementation(reg, {
    id: "aurora.button",
    contract: "button",
    provider: "acme",
    label: "Aurora button",
  });
  registerComponentImplementation(reg, {
    id: "aurora.badge",
    contract: "badge",
    provider: "acme",
    label: "Aurora badge",
  });
  registerComponentImplementation(reg, {
    id: "plain.button",
    contract: "button",
    provider: "plain",
    label: "Plain button",
  });
  registerUxPattern(reg, {
    id: "dialog.aurora",
    kind: "dialog",
    label: "Aurora dialog",
  });

  return reg;
}

describe("ui-engine extension mechanisms and compatibility fallback (P3 ultimate acceptance)", () => {
  it("selects a newly registered design system globally for button and badge", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";

    const button = resolveProvider(cfg, "button", { registry: reg });
    expect(button.value).toBe("acme");
    expect(button.source).toBe("design-system");

    const badge = resolveProvider(cfg, "badge", { registry: reg });
    expect(badge.value).toBe("acme");
    expect(badge.source).toBe("design-system");
  });

  it("resolves a design-system module default UX pattern", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";

    const ux = resolveUxPattern(cfg, "dialog", { registry: reg });
    expect(ux.value).toBe("dialog.aurora");
    expect(ux.source).toBe("design-system");
  });

  it("supports different providers and mixed compatible providers on the same screen", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";
    cfg.screens = {
      home: {
        providers: { button: "plain", badge: "acme" },
        components: { button: "plain.button", badge: "aurora.badge" },
      },
    };

    const buttonProvider = resolveProvider(cfg, "button", { screenId: "home", registry: reg });
    const badgeProvider = resolveProvider(cfg, "badge", { screenId: "home", registry: reg });
    expect(buttonProvider.value).toBe("plain");
    expect(buttonProvider.source).toBe("screen");
    expect(badgeProvider.value).toBe("acme");
    expect(badgeProvider.source).toBe("screen");
    expect(buttonProvider.value).not.toBe(badgeProvider.value);
    expect(isProviderCompatible(reg, buttonProvider.value, "button")).toBe(true);
    expect(isProviderCompatible(reg, badgeProvider.value, "badge")).toBe(true);

    const buttonImpl = resolveImplementation(cfg, "button", { screenId: "home", registry: reg });
    const badgeImpl = resolveImplementation(cfg, "badge", { screenId: "home", registry: reg });
    expect(buttonImpl.value).toBe("plain.button");
    expect(buttonImpl.source).toBe("screen");
    expect(badgeImpl.value).toBe("aurora.badge");
    expect(badgeImpl.source).toBe("screen");
  });

  it("allows component-level provider and implementation overrides", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";
    cfg.components = {
      "calendar.primary": {
        providers: { button: "plain" },
        components: { button: "plain.button" },
      },
    };

    const provider = resolveProvider(cfg, "button", {
      screenId: "calendar",
      componentId: "calendar.primary",
      registry: reg,
    });
    expect(provider.value).toBe("plain");
    expect(provider.source).toBe("component");

    const impl = resolveImplementation(cfg, "button", {
      screenId: "calendar",
      componentId: "calendar.primary",
      registry: reg,
    });
    expect(impl.value).toBe("plain.button");
    expect(impl.source).toBe("component");
  });

  it("falls back when an explicitly configured provider is incompatible with the contract", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";
    cfg.screens = { settings: { providers: { dialog: "plain" } } };

    const resolved = resolveProvider(cfg, "dialog", { screenId: "settings", registry: reg });
    expect(resolved.value).not.toBe("plain");
    expect(isProviderCompatible(reg, resolved.value, "dialog")).toBe(true);
    expect(resolved.source).toBe("fallback");
    expect(resolved.reason).toBeTruthy();
    expect(resolved.reason).toContain("plain");
    expect(resolved.reason).toContain("dialog");
  });

  it("persists custom design system and theme changes through storage round-trip", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "aurora";
    const mem = new Map<string, string>();
    const storage = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, String(value));
      },
    } as Storage;

    for (const theme of ["dark", "midnight", "light"] as const) {
      cfg.global.theme = theme;
      saveEngineConfig(cfg, storage);
      const raw = storage.getItem(ENGINE_CONFIG_STORAGE_KEY);
      expect(raw).toBeTruthy();
      const restored = JSON.parse(raw as string) as EngineConfigV1;
      expect(restored.global.designSystem).toBe("aurora");
      expect(restored.global.theme).toBe(theme);

      const button = resolveProvider(restored, "button", { registry: reg });
      expect(button.value).toBe("acme");
      expect(button.source).toBe("design-system");
    }
  });

  it("switches back to an original design system with honest module defaults", () => {
    const reg = createExtendedRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";

    const provider = resolveProvider(cfg, "button", { registry: reg });
    expect(provider.value).toBe("amazecc");
    expect(provider.source).toBe("design-system");

    const impl = resolveImplementation(cfg, "button", { registry: reg });
    expect(impl.value).toBe("classic.button");
    expect(impl.source).toBe("fallback");
  });

  it("keeps default registry module defaults honest for neobrutalism", () => {
    const cfg = defaultEngineConfig();
    expect(cfg.global.designSystem).toBe("neobrutalism");

    const tabs = resolveProvider(cfg, "tabs", { registry: defaultUiEngineRegistry });
    expect(tabs.value).toBe("radix");
    expect(tabs.source).toBe("design-system");

    const button = resolveProvider(cfg, "button", { registry: defaultUiEngineRegistry });
    expect(button.value).toBe("amazecc");
    expect(button.source).toBe("design-system");
  });

  it("falls back from an unregistered implementation to a registered implementation with a reason", () => {
    const reg = createDefaultUiEngineRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";
    cfg.screens = { settings: { components: { button: "does.not.exist" } } };

    const resolved = resolveImplementation(cfg, "button", {
      screenId: "settings",
      registry: reg,
    });
    expect(reg.components.get("button:classic.button")).toBeDefined();
    expect(resolved.value).toBe("classic.button");
    expect(resolved.source).toBe("fallback");
    expect(resolved.reason).toBeTruthy();
    expect(resolved.reason).toContain("does.not.exist");
  });
});
