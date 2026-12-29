import { afterEach, describe, expect, it } from "vitest";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import {
  getDesignSystem,
  isDesignSystemId,
  listDesignSystems,
  registerDesignSystemDef,
  resolveVariant,
  setDesignSystem,
  unregisterDesignSystemDef,
} from "@/lib/designSystem/registry";
import { resolveScreen } from "@/lib/designSystem/engine";
import { getShellExperience, listShellExperiences } from "@/lib/ui-engine/core/shells";

const AURORA = {
  id: "aurora",
  label: "Aurora",
  variants: {
    badge: { default: "bg-fuchsia-500" },
    button: { default: "bg-fuchsia-600" },
  },
  defaultProviders: { button: "amazecc" },
  description: "Custom test DS",
};

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe("design system extension mechanisms", () => {
  afterEach(() => {
    unregisterDesignSystemDef("aurora");
  });

  it("registers a new design system at runtime and resolves variants, screens, and shells", () => {
    registerDesignSystemDef(AURORA);

    expect(isDesignSystemId("aurora")).toBe(true);
    expect(isDesignSystemId("nope")).toBe(false);
    expect(listDesignSystems().map((entry) => entry.id)).toContain("aurora");
    expect(resolveVariant("aurora", "badge", "default")).toBe("bg-fuchsia-500");

    const screen = resolveScreen("home", "aurora");
    expect(screen).not.toBeNull();
    expect(screen?.designSystem).toBe("aurora");

    const shell = getShellExperience("aurora");
    expect(shell).toMatchObject({
      designSystemId: "aurora",
      shellId: "aurora",
      label: "Aurora",
      navigationLayout: "sidebar-rounded",
      companionLayout: "floating-bottom",
      description: "Custom test DS",
    });
    expect(listShellExperiences().map((experience) => experience.shellId)).toContain("aurora");
    expect(defaultUiEngineRegistry.designSystems.has("aurora")).toBe(true);
  });

  it("protects built-in design systems from registration and removal", () => {
    expect(() => registerDesignSystemDef({ ...AURORA, id: "classic" })).toThrow();
    expect(unregisterDesignSystemDef("classic")).toBe(false);
    expect(unregisterDesignSystemDef("does-not-exist")).toBe(false);
    expect(defaultUiEngineRegistry.designSystems.has("classic")).toBe(true);
  });

  it("persists a runtime-registered design system and rejects invalid stored values", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
    try {
      registerDesignSystemDef(AURORA);
      setDesignSystem("aurora");

      expect(getDesignSystem()).toBe("aurora");
      expect(storage.getItem("designSystem")).toBe("aurora");
      const engineConfig = JSON.parse(storage.getItem("uiEngine.config.v1") ?? "{}") as {
        global?: { designSystem?: string };
      };
      expect(engineConfig.global?.designSystem).toBe("aurora");

      storage.clear();
      storage.setItem("designSystem", "nope");
      expect(getDesignSystem()).toBe("neobrutalism");
    } finally {
      unregisterDesignSystemDef("aurora");
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "localStorage", originalDescriptor);
      } else {
        Reflect.deleteProperty(globalThis, "localStorage");
      }
    }
  });

  it("returns a safe shell fallback for unregistered ids and cleans up custom registrations", () => {
    expect(() => getShellExperience("unregistered-id")).not.toThrow();
    const fallback = getShellExperience("unregistered-id");
    expect(fallback).toMatchObject({
      designSystemId: "unregistered-id",
      shellId: "unregistered-id",
      label: "unregistered-id",
      navigationLayout: "sidebar-rounded",
      companionLayout: "floating-bottom",
    });
    expect(typeof fallback.description).toBe("string");
    expect(fallback.description.length).toBeGreaterThan(0);

    registerDesignSystemDef(AURORA);
    expect(unregisterDesignSystemDef("aurora")).toBe(true);
    expect(isDesignSystemId("aurora")).toBe(false);
    expect(defaultUiEngineRegistry.designSystems.has("aurora")).toBe(false);
    expect(listDesignSystems().map((entry) => entry.id)).not.toContain("aurora");
    expect(getShellExperience("unregistered-id").shellId).toBe("unregistered-id");
  });
});
