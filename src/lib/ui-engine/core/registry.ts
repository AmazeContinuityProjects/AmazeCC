import type {
  ComponentImplementation,
  ContractId,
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
export function listProvidersForContract(reg: UiEngineRegistry, contract: ContractId) {
  return [...reg.providers.values()].filter((p) => p.supportedContracts.includes(contract));
}
export function isProviderCompatible(reg: UiEngineRegistry, providerId: string, contract: ContractId) {
  const p = reg.providers.get(providerId);
  return !!p && p.supportedContracts.includes(contract);
}
