import type { DesignSystemId, PrimitiveName } from "./types";
import { resolveVariant } from "./registry";
import { SCREEN_DEFINITIONS, type ScreenDefinition, type ScreenId } from "./screens";
import { isFeatureEnabled, type FeatureDecisionMap } from "./features";

export interface ResolvedPrimitive {
  name: PrimitiveName;
  /** Resolved variant class strings keyed by variant name. */
  variants: Record<string, string>;
}

export interface ResolvedScreen {
  id: ScreenId;
  label: string;
  designSystem: DesignSystemId;
  primitives: PrimitiveName[];
  features: string[];
  /** Features enabled after applying per-feature decisions. */
  enabledFeatures: string[];
  /** Convenience: resolved class strings for common variants of each primitive. */
  resolvedPrimitives: ResolvedPrimitive[];
}

const COMMON_VARIANTS: Record<string, string[]> = {
  badge: ["default", "secondary", "destructive", "outline"],
  button: ["default", "destructive", "outline", "secondary", "ghost", "link"],
};

/** Resolve a screen definition for a design system (declarative definition -> concrete primitives). */
export function resolveScreen(
  screenId: ScreenId,
  designSystemId: DesignSystemId,
  decisions?: FeatureDecisionMap,
): ResolvedScreen | null {
  const def = SCREEN_DEFINITIONS.find((s) => s.id === screenId);
  if (!def) return null;
  const override = def.overrides?.[designSystemId];
  const primitives = override?.primitives ?? def.primitives;
  const features = override?.features ?? def.features;

  const resolvedPrimitives: ResolvedPrimitive[] = primitives.map((name) => {
    const variantNames = COMMON_VARIANTS[name] ?? [];
    const variants: Record<string, string> = {};
    for (const v of variantNames) {
      const cls = resolveVariant(designSystemId, name, v);
      if (cls) variants[v] = cls;
    }
    return { name, variants };
  });

  const enabledFeatures = features.filter((f) => isFeatureEnabled(f, decisions));
  return {
    id: def.id,
    label: def.label,
    designSystem: designSystemId,
    primitives,
    features,
    enabledFeatures,
    resolvedPrimitives,
  };
}

export function listScreens(): ScreenDefinition[] {
  return SCREEN_DEFINITIONS;
}

export function getScreenDefinition(screenId: ScreenId): ScreenDefinition | undefined {
  return SCREEN_DEFINITIONS.find((s) => s.id === screenId);
}
