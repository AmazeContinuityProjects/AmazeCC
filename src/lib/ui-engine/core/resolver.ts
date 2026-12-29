import type {
  ComponentSlotId,
  ContractId,
  DesignSystemId,
  EngineConfigV1,
  ImplementationId,
  ProviderId,
  Resolution,
  ScreenId,
} from "./contracts";
import { isProviderCompatible } from "./registry";
import type { UiEngineRegistry } from "./registry";

type Candidate<T> = { v: T | undefined; source: Resolution<T>["source"] };

function pick<T>(...vals: Candidate<T>[]): Candidate<T> {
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

function describeProviderIncompatibility(
  registry: UiEngineRegistry,
  provider: ProviderId,
  contract: ContractId,
): string {
  if (!registry.providers.has(provider)) {
    return `provider "${provider}" is not registered for "${contract}"`;
  }
  return `provider "${provider}" does not support "${contract}"`;
}

export function resolveProvider(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: {
    screenId?: ScreenId;
    componentId?: ComponentSlotId;
    fallback?: ProviderId;
    registry?: UiEngineRegistry;
  },
): Resolution<ProviderId> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const registry = opts?.registry;
  const dsModule = registry?.designSystems.get(config.global.designSystem);
  const precedence: Candidate<ProviderId>[] = [
    { v: component?.providers?.[contract], source: "component" },
    { v: screen?.providers?.[contract], source: "screen" },
    { v: ds?.providers?.[contract], source: "design-system" },
    { v: global.providers?.[contract], source: "global" },
  ];
  if (registry) {
    precedence.push({ v: dsModule?.defaultProviders?.[contract], source: "design-system" });
  }

  if (!registry) {
    const chosen = pick<ProviderId>(...precedence);
    return {
      value: (chosen.v ?? opts?.fallback ?? "amazecc") as ProviderId,
      source: chosen.v ? chosen.source : "fallback",
    };
  }

  const skipped: string[] = [];
  for (const item of precedence) {
    if (item.v === undefined) continue;
    if (isProviderCompatible(registry, item.v, contract)) {
      return {
        value: item.v,
        source: item.source,
        ...(skipped.length > 0 ? { reason: `${skipped.join("; ")}; selected "${item.v}"` } : {}),
      };
    }
    skipped.push(describeProviderIncompatibility(registry, item.v, contract));
  }

  const fallbackCandidates: ProviderId[] = [];
  if (opts?.fallback !== undefined) fallbackCandidates.push(opts.fallback);
  if (!fallbackCandidates.includes("amazecc")) fallbackCandidates.push("amazecc");
  for (const fb of fallbackCandidates) {
    if (isProviderCompatible(registry, fb, contract)) {
      return {
        value: fb,
        source: "fallback",
        ...(skipped.length > 0 ? { reason: `${skipped.join("; ")}; fell back to "${fb}"` } : {}),
      };
    }
    skipped.push(describeProviderIncompatibility(registry, fb, contract));
  }

  const firstCompatible = [...registry.providers.values()].find((p) =>
    isProviderCompatible(registry, p.id, contract),
  )?.id;
  if (firstCompatible !== undefined) {
    return {
      value: firstCompatible as ProviderId,
      source: "fallback",
      reason: `${skipped.join("; ")}; fell back to "${firstCompatible}"`,
    };
  }

  const original = precedence.find((c) => c.v !== undefined);
  const value = (original?.v ?? opts?.fallback ?? "amazecc") as ProviderId;
  return {
    value,
    source: original?.v ? original.source : "fallback",
    reason: `${skipped.length ? `${skipped.join("; ")}; ` : ""}no compatible provider supports "${contract}"; using "${value}"`,
  };
}

export function resolveImplementation(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: {
    screenId?: ScreenId;
    componentId?: ComponentSlotId;
    fallback?: ImplementationId;
    registry?: UiEngineRegistry;
  },
): Resolution<ImplementationId> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const registry = opts?.registry;
  const dsModule = registry?.designSystems.get(config.global.designSystem);
  const precedence: Candidate<ImplementationId>[] = [
    { v: component?.components?.[contract], source: "component" },
    { v: screen?.components?.[contract], source: "screen" },
    { v: ds?.components?.[contract], source: "design-system" },
    { v: global.components?.[contract], source: "global" },
  ];
  if (registry) {
    precedence.push({ v: dsModule?.defaultComponents?.[contract], source: "design-system" });
  }

  if (!registry) {
    const chosen = pick<ImplementationId>(...precedence);
    return {
      value: (chosen.v ?? opts?.fallback ?? `${config.global.designSystem}.${contract}`) as ImplementationId,
      source: chosen.v ? chosen.source : "fallback",
    };
  }

  const resolvedProvider = resolveProvider(config, contract, {
    screenId: opts?.screenId,
    componentId: opts?.componentId,
    registry,
  }).value;

  const skipped: string[] = [];
  const getRegistered = (id: ImplementationId) => registry.components.get(`${contract}:${id}`);
  const isAcceptable = (id: ImplementationId) => {
    const impl = getRegistered(id);
    if (!impl) {
      return {
        ok: false as const,
        reason: `implementation "${id}" is not registered for "${contract}"`,
      };
    }
    if (!isProviderCompatible(registry, impl.provider, contract)) {
      return {
        ok: false as const,
        reason: `implementation "${id}" provider "${impl.provider}" does not support "${contract}"`,
      };
    }
    if (resolvedProvider && impl.provider !== resolvedProvider) {
      return {
        ok: false as const,
        reason: `implementation "${id}" provider "${impl.provider}" does not match resolved provider "${resolvedProvider}" for "${contract}"`,
      };
    }
    return { ok: true as const, impl };
  };

  for (const item of precedence) {
    if (item.v === undefined) continue;
    const check = isAcceptable(item.v);
    if (check.ok) {
      return {
        value: item.v,
        source: item.source,
        ...(skipped.length > 0 ? { reason: `${skipped.join("; ")}; selected "${item.v}"` } : {}),
      };
    }
    skipped.push(check.reason);
  }

  const dsFallback = `${config.global.designSystem}.${contract}` as ImplementationId;
  const fallbackCandidates: ImplementationId[] = [];
  if (opts?.fallback !== undefined) fallbackCandidates.push(opts.fallback);
  if (!fallbackCandidates.includes(dsFallback)) fallbackCandidates.push(dsFallback);
  // Prefer fallbacks whose provider matches the resolved provider (already enforced by isAcceptable,
  // but keep order: explicit fallback, ds fallback). Then scan any registered impl for this contract
  // that matches the resolved provider.
  for (const fb of fallbackCandidates) {
    const check = isAcceptable(fb);
    if (check.ok) {
      return {
        value: fb,
        source: "fallback",
        ...(skipped.length > 0 ? { reason: `${skipped.join("; ")}; fell back to "${fb}"` } : {}),
      };
    }
    // Avoid duplicate skip reasons for the same id already evaluated.
    if (!skipped.includes(check.reason)) skipped.push(check.reason);
  }

  const firstCompatible = [...registry.components.values()].find((impl) => {
    if (impl.contract !== contract) return false;
    if (!isProviderCompatible(registry, impl.provider, contract)) return false;
    if (resolvedProvider && impl.provider !== resolvedProvider) return false;
    return true;
  });
  if (firstCompatible) {
    return {
      value: firstCompatible.id,
      source: "fallback",
      reason: `${skipped.join("; ")}; fell back to "${firstCompatible.id}"`,
    };
  }

  const original = precedence.find((c) => c.v !== undefined);
  const value = (original?.v ?? opts?.fallback ?? dsFallback) as ImplementationId;
  return {
    value,
    source: original?.v ? original.source : "fallback",
    reason: `${skipped.length ? `${skipped.join("; ")}; ` : ""}no registered implementation for "${contract}" compatible with provider "${resolvedProvider}"; using "${value}"`,
  };
}

export function resolveVariant(
  config: EngineConfigV1,
  contract: ContractId,
  opts?: {
    screenId?: ScreenId;
    componentId?: ComponentSlotId;
    fallback?: string;
    registry?: UiEngineRegistry;
  },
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
  opts?: {
    screenId?: ScreenId;
    componentId?: ComponentSlotId;
    fallback?: string;
    registry?: UiEngineRegistry;
  },
): Resolution<string> {
  const { component, screen, ds, global } = getOverride(config, opts?.screenId, opts?.componentId);
  const dsModule = opts?.registry?.designSystems.get(config.global.designSystem);
  const candidates: Candidate<string>[] = [
    { v: component?.ux?.[slot], source: "component" },
    { v: screen?.ux?.[slot], source: "screen" },
    { v: ds?.ux?.[slot], source: "design-system" },
    { v: global.ux?.[slot], source: "global" },
  ];
  if (opts?.registry) {
    candidates.push({ v: dsModule?.defaultUx?.[slot], source: "design-system" });
  }
  const chosen = pick<string>(...candidates);
  return { value: chosen.v ?? opts?.fallback ?? "default", source: chosen.v ? chosen.source : "fallback" };
}

export function explainResolution<T>(r: Resolution<T>): string {
  return `${String(r.value)} (source: ${r.source}${r.reason ? `, reason: ${r.reason}` : ""})`;
}
