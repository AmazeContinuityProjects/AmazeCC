import type { DesignSystemDef, DesignSystemId, PrimitiveName } from "./types";
import { CLASSIC_VARIANTS, DESIGN_SYSTEMS, NEOBRUTALISM_VARIANTS } from "./variants";
import { defaultEngineConfig, loadEngineConfig, saveEngineConfig } from "@/lib/ui-engine/core/config";

export const DESIGN_SYSTEM_STORAGE_KEY = "designSystem";
export const FONT_PRESET_STORAGE_KEY = "designSystem.fontPreset";

export type FontPresetId = "default" | "geist" | "system";

export const FONT_PRESETS: { id: FontPresetId; label: string }[] = [
  { id: "default", label: "Default (brand)" },
  { id: "geist", label: "Geist (modern)" },
  { id: "system", label: "System" },
];

/** The brand token layer (D1) is canonical, so neobrutalism is the default. */
const DEFAULT_DESIGN_SYSTEM: DesignSystemId = "neobrutalism";
const DEFAULT_FONT_PRESET: FontPresetId = "default";

function isFontPresetId(value: unknown): value is FontPresetId {
  return value === "default" || value === "geist" || value === "system";
}

function isDesignSystemId(value: unknown): value is DesignSystemId {
  return value === "classic" || value === "neobrutalism" || value === "minimalist";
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

/** Read the persisted design system, falling back to the default on invalid or unavailable storage. */
export function getDesignSystem(): DesignSystemId {
  try {
    const stored = localStorage.getItem(DESIGN_SYSTEM_STORAGE_KEY);
    if (isDesignSystemId(stored)) return stored;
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
  const system = DESIGN_SYSTEMS.find((entry) => entry.id === designSystemId);
  if (system) {
    const resolved = lookupVariant(system.variants, primitive, variant);
    if (resolved) return resolved;
  }
  return (
    lookupVariant(NEOBRUTALISM_VARIANTS, primitive, variant) || lookupVariant(CLASSIC_VARIANTS, primitive, variant)
  );
}

/** All registered design systems, in display order. */
export function listDesignSystems(): DesignSystemDef[] {
  return DESIGN_SYSTEMS;
}
