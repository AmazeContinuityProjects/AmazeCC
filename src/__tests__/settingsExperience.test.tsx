import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { UiEngineRegistryPanel } from "@/components/custom/header/UiEngineRegistryPanel";
import { defaultEngineConfig, saveEngineConfig } from "@/lib/ui-engine/core/config";
import type { EngineConfigV1 } from "@/lib/ui-engine/core/contracts";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import {
  hasDesignUxOverrides,
  resetDesignUxOverrides,
  setScreenDesignSystem,
  setScreenUxOverride,
  setScreenVariantOverride,
  uxPatternOptionsForSlot,
} from "@/lib/ui-engine/core/settingsHelpers";

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalWindowLocalStorage =
  typeof window !== "undefined" ? Object.getOwnPropertyDescriptor(window, "localStorage") : undefined;

function installMockLocalStorage(): Storage {
  const store = new Map<string, string>();
  const mock: Storage = {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", { value: mock, configurable: true, writable: true });
  }
  return mock;
}

function restoreLocalStorage() {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  } else {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
  if (typeof window !== "undefined") {
    if (originalWindowLocalStorage) {
      Object.defineProperty(window, "localStorage", originalWindowLocalStorage);
    } else {
      Reflect.deleteProperty(window, "localStorage");
    }
  }
}

afterEach(() => {
  cleanup();
  restoreLocalStorage();
});

describe("settingsHelpers", () => {
  it("derives UX pattern options per slot from registered patterns only", () => {
    expect(uxPatternOptionsForSlot(defaultUiEngineRegistry, "sidebar").map((o) => o.value)).toEqual([
      "sidebar.rounded",
      "sidebar.modern",
    ]);
    expect(uxPatternOptionsForSlot(defaultUiEngineRegistry, "mobile-nav").map((o) => o.value)).toEqual([
      "mobile-nav.rounded",
      "mobile-nav.modern",
    ]);
    expect(uxPatternOptionsForSlot(defaultUiEngineRegistry, "dialog").map((o) => o.value)).toEqual([
      "dialog.default",
      "dialog.compact",
    ]);
    expect(uxPatternOptionsForSlot(defaultUiEngineRegistry, "feedback").map((o) => o.value)).toEqual([
      "feedback.default",
      "feedback.compact",
    ]);
    expect(uxPatternOptionsForSlot(defaultUiEngineRegistry, "sidebar")[0].label).toBe(
      "sidebar.rounded — Rounded sidebar",
    );
  });

  it("sets and deletes a screen UX override without mutating the input", () => {
    const base = defaultEngineConfig();
    const withOverride = setScreenUxOverride(base, "home", "dialog", "dialog.compact");
    expect(base.screens).toEqual({});
    expect(withOverride).not.toBe(base);
    expect(withOverride.screens?.home?.ux?.dialog).toBe("dialog.compact");

    const cleared = setScreenUxOverride(withOverride, "home", "dialog", undefined);
    expect(cleared.screens?.home).toBeUndefined();
    expect(withOverride.screens?.home?.ux?.dialog).toBe("dialog.compact");

    const withDs = setScreenDesignSystem(base, "home", "minimalist");
    const withUx = setScreenUxOverride(withDs, "home", "sidebar", "sidebar.modern");
    const uxCleared = setScreenUxOverride(withUx, "home", "sidebar", undefined);
    expect(uxCleared.screens?.home?.designSystem).toBe("minimalist");
    expect(uxCleared.screens?.home?.ux).toBeUndefined();
  });

  it("sets and deletes a screen design system override while keeping other fields", () => {
    const base = defaultEngineConfig();
    const withUx = setScreenUxOverride(base, "home", "feedback", "feedback.compact");
    const withDs = setScreenDesignSystem(withUx, "home", "classic");
    expect(base.screens).toEqual({});
    expect(withDs.screens?.home?.designSystem).toBe("classic");
    expect(withDs.screens?.home?.ux?.feedback).toBe("feedback.compact");

    const cleared = setScreenDesignSystem(withDs, "home", undefined);
    expect(cleared.screens?.home?.designSystem).toBeUndefined();
    expect(cleared.screens?.home?.ux?.feedback).toBe("feedback.compact");
  });

  it("sets and deletes a screen component variant override", () => {
    const base = defaultEngineConfig();
    const withVariant = setScreenVariantOverride(base, "home", "button", "ghost");
    expect(base.screens).toEqual({});
    expect(withVariant.screens?.home?.variants?.button).toBe("ghost");

    const cleared = setScreenVariantOverride(withVariant, "home", "button", undefined);
    expect(cleared.screens?.home).toBeUndefined();
    expect(withVariant.screens?.home?.variants?.button).toBe("ghost");
  });

  it("resets every override surface while preserving design system, theme, and font preset", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";
    cfg.global.theme = "dark";
    cfg.global.fontPreset = "geist";
    cfg.global.providers = { button: "plain" };
    cfg.global.components = { button: "plain.button" };
    cfg.global.variants = { button: "ghost" };
    cfg.global.ux = { dialog: "dialog.compact" };
    cfg.designSystems = { classic: { providers: { button: "plain" } } };
    cfg.screens = {
      home: { designSystem: "minimalist", ux: { sidebar: "sidebar.modern" } },
    };
    cfg.components = {
      "home.primary": { providers: { button: "plain" }, components: { button: "plain.button" } },
    };
    const snapshot = JSON.parse(JSON.stringify(cfg)) as EngineConfigV1;
    expect(hasDesignUxOverrides(cfg)).toBe(true);

    const reset = resetDesignUxOverrides(cfg);
    expect(cfg).toEqual(snapshot);
    expect(reset).not.toBe(cfg);
    expect(reset.global.designSystem).toBe("classic");
    expect(reset.global.theme).toBe("dark");
    expect(reset.global.fontPreset).toBe("geist");
    expect(reset.global.providers).toEqual({});
    expect(reset.global.components).toEqual({});
    expect(reset.global.variants).toEqual({});
    expect(reset.global.ux).toEqual({});
    expect(reset.designSystems).toEqual({});
    expect(reset.screens).toEqual({});
    expect(reset.components).toEqual({});
    expect(hasDesignUxOverrides(reset)).toBe(false);
    expect(hasDesignUxOverrides(defaultEngineConfig())).toBe(false);
  });
});

describe("UiEngineRegistryPanel settings experience", () => {
  beforeEach(() => {
    const storage = installMockLocalStorage();
    storage.clear();
  });

  it("shows registered options and resolved sources, and persists control changes", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.global.providers = { button: "plain" };
    cfg.global.components = { button: "plain.button" };
    cfg.global.ux = { dialog: "dialog.compact" };
    saveEngineConfig(cfg);

    render(<UiEngineRegistryPanel />);

    const dialogSelect = screen.getByLabelText("Dialog pattern") as HTMLSelectElement;
    const dialogOptionValues = Array.from(dialogSelect.options).map((o) => o.value);
    expect(dialogOptionValues).toEqual(["dialog.default", "dialog.compact"]);
    expect(dialogSelect.value).toBe("dialog.compact");

    const providerSelect = screen.getByLabelText("button provider") as HTMLSelectElement;
    expect(Array.from(providerSelect.options).map((o) => o.value)).toContain("plain");
    expect(providerSelect.value).toBe("plain");

    const implementationSelect = screen.getByLabelText("button") as HTMLSelectElement;
    expect(Array.from(implementationSelect.options).map((o) => o.value)).toContain("plain.button");
    expect(implementationSelect.value).toBe("plain.button");

    const dialogSource = document.querySelector('[data-ux-slot="dialog"]');
    expect(dialogSource?.getAttribute("data-ux-source")).toBe("global");
    expect(dialogSource?.textContent).toBe("Effective: dialog.compact (source: global)");

    const buttonSource = document.querySelector('[data-contract="button"]');
    expect(buttonSource?.getAttribute("data-provider-source")).toBe("global");
    expect(buttonSource?.getAttribute("data-implementation-source")).toBe("global");
    expect(buttonSource?.textContent).toContain("Effective: plain -> plain.button (sources: global, global)");

    fireEvent.change(dialogSelect, { target: { value: "dialog.default" } });
    fireEvent.change(providerSelect, { target: { value: "__default__" } });
    fireEvent.change(implementationSelect, { target: { value: "__default__" } });

    const saved = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}") as EngineConfigV1;
    expect(saved.global.designSystem).toBe("neobrutalism");
    expect(saved.global.ux?.dialog).toBe("dialog.default");
    expect(saved.global.providers?.button).toBeUndefined();
    expect(saved.global.components?.button).toBeUndefined();
  });
});
