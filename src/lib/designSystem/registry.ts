import type { DesignSystemDef, DesignSystemId, PrimitiveName } from "./types";
import { CLASSIC_VARIANTS, DESIGN_SYSTEMS, NEOBRUTALISM_VARIANTS } from "./variants";

export const DESIGN_SYSTEM_STORAGE_KEY = "designSystem";

/** The brand token layer (D1) is canonical, so neobrutalism is the default. */
const DEFAULT_DESIGN_SYSTEM: DesignSystemId = "neobrutalism";

function isDesignSystemId(value: unknown): value is DesignSystemId {
  return value === "classic" || value === "neobrutalism";
}

/** Apply the design system to the document root so scoped tokens (D7) take effect. */
export function applyDesignSystem(id: DesignSystemId): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.designSystem = id;
}

/** Read the persisted design system, falling back to the default on invalid or unavailable storage. */
export function getDesignSystem(): DesignSystemId {
  try {
    const stored = localStorage.getItem(DESIGN_SYSTEM_STORAGE_KEY);
    return isDesignSystemId(stored) ? stored : DEFAULT_DESIGN_SYSTEM;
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
