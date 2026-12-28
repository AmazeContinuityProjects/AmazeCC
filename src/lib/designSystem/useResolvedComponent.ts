"use client";

import { useDesignSystemId, useEngineConfig } from "@/lib/designSystem/useDesignSystem";
import { resolveVariant as resolveDsVariant } from "@/lib/designSystem/registry";
import {
  resolveImplementation,
  resolveProvider,
  resolveVariant,
  resolveUxPattern,
} from "@/lib/ui-engine/core/resolver";
import { useUiScreenId } from "@/lib/ui-engine/core/screenContext";
import type { ContractId } from "@/lib/ui-engine/core/contracts";

export function useResolvedComponentVariant(
  contract: ContractId,
  fallbackVariant = "default",
  componentId?: string,
): string {
  const ds = useDesignSystemId();
  const engine = useEngineConfig();
  const screenId = useUiScreenId();
  const v = resolveVariant(engine, contract, { screenId, componentId, fallback: fallbackVariant });
  // if engine explicitly set a variant name, try it as DS variant id too; otherwise use fallbackVariant
  const variantName = v.source === "fallback" ? fallbackVariant : v.value;
  return resolveDsVariant(ds, contract as any, variantName) || resolveDsVariant(ds, contract as any, fallbackVariant);
}

export function useResolvedComponentMeta(contract: ContractId, componentId?: string) {
  const engine = useEngineConfig();
  const screenId = useUiScreenId();
  return {
    screenId,
    provider: resolveProvider(engine, contract, { screenId, componentId }),
    implementation: resolveImplementation(engine, contract, { screenId, componentId }),
    variant: resolveVariant(engine, contract, { screenId, componentId }),
  };
}

export function useResolvedUxPattern(slot: string, fallback = "default", componentId?: string) {
  const engine = useEngineConfig();
  const screenId = useUiScreenId();
  return resolveUxPattern(engine, slot, { screenId, componentId, fallback });
}
