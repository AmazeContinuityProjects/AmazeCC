import type { ContractId, DesignSystemId, EngineConfigV1, ScreenId } from "./contracts";
import type { UiEngineRegistry } from "./registry";

export type UxSlotKind = "sidebar" | "mobile-nav" | "dialog" | "feedback";

/**
 * Derive UX pattern options from the real registered UX patterns for a slot.
 * Map insertion order is preserved so the list is stable for a given registry.
 */
export function uxPatternOptionsForSlot(
  registry: UiEngineRegistry,
  slot: UxSlotKind,
): { value: string; label: string }[] {
  return [...registry.uxPatterns.values()]
    .filter((pattern) => {
      if (slot === "sidebar") return pattern.kind === "navigation" && pattern.id.startsWith("sidebar.");
      if (slot === "mobile-nav") return pattern.kind === "navigation" && pattern.id.startsWith("mobile-nav.");
      return pattern.kind === slot;
    })
    .map((pattern) => ({
      value: pattern.id,
      label: `${pattern.id} — ${pattern.label}`,
    }));
}

function hasEntries(record: object | undefined): boolean {
  return record !== undefined && Object.keys(record).length > 0;
}

function cleanScreen(
  next: EngineConfigV1,
  screenId: ScreenId,
  screen: NonNullable<EngineConfigV1["screens"]>[ScreenId],
): void {
  const screens = { ...(next.screens ?? {}) };
  if (hasEntries(screen)) screens[screenId] = screen;
  else delete screens[screenId];
  next.screens = screens;
}

export function setScreenDesignSystem(
  config: EngineConfigV1,
  screenId: ScreenId,
  designSystem: DesignSystemId | undefined,
): EngineConfigV1 {
  const next = structuredClone(config);
  const existing = { ...(next.screens?.[screenId] ?? {}) };
  if (designSystem === undefined) delete existing.designSystem;
  else existing.designSystem = designSystem;
  cleanScreen(next, screenId, existing);
  return next;
}

export function setScreenUxOverride(
  config: EngineConfigV1,
  screenId: ScreenId,
  slot: UxSlotKind,
  value: string | undefined,
): EngineConfigV1 {
  const next = structuredClone(config);
  const existing = { ...(next.screens?.[screenId] ?? {}) };
  const ux = { ...(existing.ux ?? {}) };
  if (value === undefined) delete ux[slot];
  else ux[slot] = value;
  if (hasEntries(ux)) existing.ux = ux;
  else delete existing.ux;
  cleanScreen(next, screenId, existing);
  return next;
}

export function setScreenVariantOverride(
  config: EngineConfigV1,
  screenId: ScreenId,
  contract: ContractId,
  value: string | undefined,
): EngineConfigV1 {
  const next = structuredClone(config);
  const existing = { ...(next.screens?.[screenId] ?? {}) };
  const variants = { ...(existing.variants ?? {}) };
  if (value === undefined) delete variants[contract];
  else variants[contract] = value;
  if (hasEntries(variants)) existing.variants = variants;
  else delete existing.variants;
  cleanScreen(next, screenId, existing);
  return next;
}

/**
 * Clear every Design & UX override surface while keeping the user's chosen
 * design system, theme, and font preset.
 */
export function resetDesignUxOverrides(config: EngineConfigV1): EngineConfigV1 {
  const next = structuredClone(config);
  const globalConfig: EngineConfigV1["global"] = {
    designSystem: config.global.designSystem,
    providers: {},
    components: {},
    variants: {},
    ux: {},
  };
  if (config.global.theme !== undefined) globalConfig.theme = config.global.theme;
  if (config.global.fontPreset !== undefined) globalConfig.fontPreset = config.global.fontPreset;
  next.version = 1;
  next.global = globalConfig;
  next.designSystems = {};
  next.screens = {};
  next.components = {};
  return next;
}

export function hasDesignUxOverrides(config: EngineConfigV1): boolean {
  const global = config.global;
  if (
    hasEntries(global.providers) ||
    hasEntries(global.components) ||
    hasEntries(global.variants) ||
    hasEntries(global.ux)
  ) {
    return true;
  }
  if (Object.values(config.designSystems ?? {}).some((ds) => hasEntries(ds))) return true;
  if (Object.values(config.screens ?? {}).some((screen) => hasEntries(screen))) return true;
  if (Object.values(config.components ?? {}).some((component) => hasEntries(component))) return true;
  return false;
}
