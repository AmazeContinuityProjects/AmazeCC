import type {
  ComponentSlotId,
  ContractId,
  DesignSystemId,
  EngineConfigV1,
  ImplementationId,
  OverrideConfig,
  ProviderId,
  Resolution,
  ScreenId,
} from "./contracts";

function pick<T>(...vals: Array<{ v: T | undefined; source: Resolution<T>["source"] }>): {
  v: T | undefined;
  source: Resolution<T>["source"];
} {
  for (const item of vals) {
    if (item.v !== undefined) return item;
  }
  return { v: undefined, source: "fallback" };
}

function getOverride(config: EngineConfigV1, screenId?: ScreenId, componentId?: ComponentSlotId) {
  const component = componentId ? config.components?.[componentId] : undefined;
  const screen = screenId ? config.screens?.[screenId] : undefined;
  const ds = config.designSystems?.[config.global.designSystem as DesignSystemId];
  const global = config.global;
  return { component, screen, ds, global };
}

export function resolveProvider(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: { screenId?: ScreenId; componentId?: ComponentSlotId; fallback?: ProviderId },
): Resolution<ProviderId> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const chosen = pick<ProviderId>(
    { v: component?.providers?.[contract], source: "component" },
    { v: screen?.providers?.[contract], source: "screen" },
    { v: ds?.providers?.[contract], source: "design-system" },
    { v: global.providers?.[contract], source: "global" },
  );
  return {
    value: (chosen.v ?? opts?.fallback ?? "amazecc") as ProviderId,
    source: chosen.v ? chosen.source : "fallback",
  };
}

export function resolveImplementation(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: { screenId?: ScreenId; componentId?: ComponentSlotId; fallback?: ImplementationId },
): Resolution<ImplementationId> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const chosen = pick<ImplementationId>(
    { v: component?.components?.[contract], source: "component" },
    { v: screen?.components?.[contract], source: "screen" },
    { v: ds?.components?.[contract], source: "design-system" },
    { v: global.components?.[contract], source: "global" },
  );
  return {
    value: (chosen.v ?? opts?.fallback ?? `${config.global.designSystem}.${contract}`) as ImplementationId,
    source: chosen.v ? chosen.source : "fallback",
  };
}

export function resolveVariant(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: { screenId?: ScreenId; componentId?: ComponentSlotId; fallback?: string },
): Resolution<string> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const chosen = pick<string>(
    { v: component?.variants?.[contract], source: "component" },
    { v: screen?.variants?.[contract], source: "screen" },
    { v: ds?.variants?.[contract], source: "design-system" },
    { v: global.variants?.[contract], source: "global" },
  );
  return { value: chosen.v ?? opts?.fallback ?? "default", source: chosen.v ? chosen.source : "fallback" };
}

export function resolveUxPattern(
  config: EngineConfigV1,
  slot: string,
  opts?: { screenId?: ScreenId; componentId?: ComponentSlotId; fallback?: string },
): Resolution<string> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const chosen = pick<string>(
    { v: component?.ux?.[slot], source: "component" },
    { v: screen?.ux?.[slot], source: "screen" },
    { v: ds?.ux?.[slot], source: "design-system" },
    { v: global.ux?.[slot], source: "global" },
  );
  return { value: chosen.v ?? opts?.fallback ?? "default", source: chosen.v ? chosen.source : "fallback" };
}

export function explainResolution<T>(r: Resolution<T>): string {
  return `${String(r.value)} (source: ${r.source}${r.reason ? `, reason: ${r.reason}` : ""})`;
}
