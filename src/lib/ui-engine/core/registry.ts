import type {
  ComponentImplementation,
  DesignSystemModule,
  PrimitiveProviderModule,
  UxPatternModule,
} from "./contracts";

export interface UiEngineRegistry {
  designSystems: Map<string, DesignSystemModule>;
  providers: Map<string, PrimitiveProviderModule>;
  components: Map<string, ComponentImplementation>;
  uxPatterns: Map<string, UxPatternModule>;
}

export function createRegistry(): UiEngineRegistry {
  return {
    designSystems: new Map(),
    providers: new Map(),
    components: new Map(),
    uxPatterns: new Map(),
  };
}

export function registerDesignSystem(reg: UiEngineRegistry, mod: DesignSystemModule) {
  reg.designSystems.set(mod.id, mod);
  return reg;
}
export function registerProvider(reg: UiEngineRegistry, mod: PrimitiveProviderModule) {
  reg.providers.set(mod.id, mod);
  return reg;
}
export function registerComponentImplementation(reg: UiEngineRegistry, mod: ComponentImplementation) {
  reg.components.set(`${mod.contract}:${mod.id}`, mod);
  return reg;
}
export function registerUxPattern(reg: UiEngineRegistry, mod: UxPatternModule) {
  reg.uxPatterns.set(mod.id, mod);
  return reg;
}

export function listDesignSystems(reg: UiEngineRegistry) {
  return [...reg.designSystems.values()];
}
export function listProvidersForContract(reg: UiEngineRegistry, contract: string) {
  return [...reg.providers.values()].filter((p) => p.supportedContracts.includes(contract as any));
}
export function isProviderCompatible(reg: UiEngineRegistry, providerId: string, contract: string) {
  const p = reg.providers.get(providerId);
  return !!p && p.supportedContracts.includes(contract as any);
}
