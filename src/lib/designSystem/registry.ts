import type { BuiltInDesignSystemId, DesignSystemDef, DesignSystemId, PrimitiveName } from "./types";
import { CLASSIC_VARIANTS, DESIGN_SYSTEMS, NEOBRUTALISM_VARIANTS } from "./variants";
import { ENGINE_CONFIG_STORAGE_KEY, loadEngineConfig, saveEngineConfig } from "@/lib/ui-engine/core/config";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { registerDesignSystem } from "@/lib/ui-engine/core/registry";
import type { DesignSystemModule } from "@/lib/ui-engine/core/contracts";

export const DESIGN_SYSTEM_STORAGE_KEY = "designSystem";
export const FONT_PRESET_STORAGE_KEY = "designSystem.fontPreset";

export type FontPresetId = "default" | "geist" | "system";

export const FONT_PRESETS: { id: FontPresetId; label: string }[] = [
  { id: "default", label: "Default (brand)" },
  { id: "geist", label: "Geist (modern)" },
  { id: "system", label: "System" },
];

/** Neobrutalism is the overriding default; classic and UniCC remain opt-in. */
const DEFAULT_DESIGN_SYSTEM: DesignSystemId = "neobrutalism";
const DEFAULT_FONT_PRESET: FontPresetId = "default";

/**
 * Runtime-registered custom design systems. Built-ins stay in `variants.ts` and
 * are protected from replacement/removal through the registration helpers.
 */
const customDesignSystems: DesignSystemDef[] = [];

function isBuiltInDesignSystemId(value: string): value is BuiltInDesignSystemId {
  return value === "classic" || value === "neobrutalism" || value === "minimalist";
}

function isFontPresetId(value: unknown): value is FontPresetId {
  return value === "default" || value === "geist" || value === "system";
}

export function isDesignSystemId(value: unknown): value is DesignSystemId {
  if (typeof value !== "string" || value.length === 0) return false;
  if (isBuiltInDesignSystemId(value)) return true;
  if (customDesignSystems.some((entry) => entry.id === value)) return true;
  return defaultUiEngineRegistry.designSystems.has(value);
}

/**
 * Register a custom design system at runtime. Re-registering an existing custom
 * id replaces its definition (idempotent update). Built-in ids are protected
 * and throw.
 */
export function registerDesignSystemDef(def: DesignSystemDef): void {
  if (typeof def?.id !== "string" || def.id.length === 0) {
    throw new Error("Cannot register a design system without a non-empty id.");
  }
  if (isBuiltInDesignSystemId(def.id)) {
    throw new Error(`Cannot register design system "${def.id}": built-in design systems are protected.`);
  }
  const existingIndex = customDesignSystems.findIndex((entry) => entry.id === def.id);
  if (existingIndex === -1) {
    customDesignSystems.push(def);
  } else {
    customDesignSystems[existingIndex] = def;
  }
  const designModule: DesignSystemModule = {
    id: def.id,
    label: def.label,
    defaultProviders: def.defaultProviders as DesignSystemModule["defaultProviders"],
    defaultComponents: def.defaultComponents as DesignSystemModule["defaultComponents"],
    defaultUx: def.defaultUx,
  };
  registerDesignSystem(defaultUiEngineRegistry, designModule);
}

/** Remove a custom design system from the runtime registry. Built-ins and unknown ids return false. */
export function unregisterDesignSystemDef(id: string): boolean {
  if (typeof id !== "string" || isBuiltInDesignSystemId(id)) return false;
  const index = customDesignSystems.findIndex((entry) => entry.id === id);
  if (index === -1) return false;
  customDesignSystems.splice(index, 1);
  defaultUiEngineRegistry.designSystems.delete(id);
  return true;
}

/** Apply the design system to the document root so scoped tokens (D7) take effect. */
export function applyDesignSystem(id: DesignSystemId): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.designSystem = id;
}

export function applyFontPreset(id: FontPresetId): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fontPreset = id;
}

export function getFontPreset(): FontPresetId {
  try {
    const stored = localStorage.getItem(FONT_PRESET_STORAGE_KEY);
    if (isFontPresetId(stored)) return stored;
    const cfg = loadEngineConfig();
    if (isFontPresetId(cfg.global.fontPreset)) return cfg.global.fontPreset;
    return DEFAULT_FONT_PRESET;
  } catch {
    return DEFAULT_FONT_PRESET;
  }
}

export function setFontPreset(id: FontPresetId): void {
  try {
    localStorage.setItem(FONT_PRESET_STORAGE_KEY, id);
  } catch {
    // ignore
  }
  try {
    const cfg = loadEngineConfig();
    cfg.global.fontPreset = id;
    saveEngineConfig(cfg);
  } catch {
    // ignore
  }
  applyFontPreset(id);
}

/**
 * Read a configured custom design system directly from the raw engine config.
 * `loadEngineConfig` migrates/sanitizes persisted values against built-ins, so
 * runtime-registered ids need to be recovered from the stored JSON first.
 */
function readRawEngineDesignSystem(): string | null {
  try {
    const raw = localStorage.getItem(ENGINE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const cfg = parsed as { version?: unknown; global?: unknown };
    if (cfg.version !== 1 || typeof cfg.global !== "object" || cfg.global === null) return null;
    const designSystem = (cfg.global as { designSystem?: unknown }).designSystem;
    return typeof designSystem === "string" ? designSystem : null;
  } catch {
    return null;
  }
}

/** Read the persisted design system, falling back to the default on invalid or unavailable storage. */
export function getDesignSystem(): DesignSystemId {
  try {
    const stored = localStorage.getItem(DESIGN_SYSTEM_STORAGE_KEY);
    if (isDesignSystemId(stored)) return stored;
    if (stored === null) {
      // No stored value: the root attribute mirrors the active system
      // (see applyDesignSystem); honor it so callers that only set the
      // attribute (tests, embedded hosts) still resolve consistently.
      if (typeof document !== "undefined" && isDesignSystemId(document.documentElement.dataset.designSystem))
        return document.documentElement.dataset.designSystem;
    }
    const rawConfigured = readRawEngineDesignSystem();
    if (isDesignSystemId(rawConfigured)) return rawConfigured;
    const cfg = loadEngineConfig();
    if (isDesignSystemId(cfg.global.designSystem)) return cfg.global.designSystem;
    return DEFAULT_DESIGN_SYSTEM;
  } catch {
    return DEFAULT_DESIGN_SYSTEM;
  }
}

/** Persist the selected design system and apply it to the document root. */
export function setDesignSystem(id: DesignSystemId): void {
  try {
    localStorage.setItem(DESIGN_SYSTEM_STORAGE_KEY, id);
  } catch {
    // Ignore unavailable or quota-limited storage.
  }
  try {
    const cfg = loadEngineConfig();
    cfg.global.designSystem = id;
    saveEngineConfig(cfg);
  } catch {
    // ignore
  }
  applyDesignSystem(id);
}

/** Own-property lookup so names like "toString" cannot resolve from Object.prototype. */
function lookupVariant(map: DesignSystemDef["variants"], primitive: PrimitiveName, variant: string): string {
  const primitiveVariants = Object.prototype.hasOwnProperty.call(map, primitive) ? map[primitive] : undefined;
  if (!primitiveVariants || !Object.prototype.hasOwnProperty.call(primitiveVariants, variant)) {
    return "";
  }
  return primitiveVariants[variant] ?? "";
}

/**
 * Resolve a primitive's class string for the selected design system.
 * Falls back to the neobrutalism map, then the classic map, then to an empty string.
 */
export function resolveVariant(designSystemId: DesignSystemId, primitive: PrimitiveName, variant: string): string {
  const system = listDesignSystems().find((entry) => entry.id === designSystemId);
  if (system) {
    const resolved = lookupVariant(system.variants, primitive, variant);
    if (resolved) return resolved;
  }
  return (
    lookupVariant(NEOBRUTALISM_VARIANTS, primitive, variant) || lookupVariant(CLASSIC_VARIANTS, primitive, variant)
  );
}

/** All registered design systems, in display order (built-ins first, then custom). */
export function listDesignSystems(): DesignSystemDef[] {
  return [...DESIGN_SYSTEMS, ...customDesignSystems];
}
