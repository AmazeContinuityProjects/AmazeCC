export type DesignSystemId = "classic" | "neobrutalism" | "minimalist" | (string & {});
export type ThemeId = "light" | "dark" | "midnight" | "system";
export type ContractId =
  | "button"
  | "badge"
  | "card"
  | "dialog"
  | "sheet"
  | "input"
  | "select"
  | "tabs"
  | "toggle-group"
  | "tooltip"
  | "popover"
  | "table"
  | "menu"
  | "command-palette"
  | "sidebar"
  | "mobile-nav"
  | (string & {});

export type ProviderId = "amazecc" | "radix" | "base-ui" | "shadcn" | (string & {});
export type ImplementationId = string;
export type ScreenId = string;
export type ComponentSlotId = string;

export interface CapabilityMeta {
  id: string;
  label: string;
  description?: string;
  supportedContracts?: ContractId[];
  supportedThemes?: ThemeId[];
}

export interface DesignSystemModule {
  id: DesignSystemId;
  label: string;
  defaultProviders?: Partial<Record<ContractId, ProviderId>>;
  defaultComponents?: Partial<Record<ContractId, ImplementationId>>;
  defaultUx?: Partial<Record<string, string>>;
  supportedThemes?: ThemeId[];
}

export interface PrimitiveProviderModule {
  id: ProviderId;
  label: string;
  supportedContracts: ContractId[];
}

export interface ComponentImplementation {
  id: ImplementationId;
  contract: ContractId;
  provider: ProviderId;
  label: string;
  variants?: string[];
}

export interface UxPatternModule {
  id: string;
  kind: "navigation" | "layout" | "interaction" | "feedback" | "search" | "dialog" | (string & {});
  label: string;
}

export interface OverrideConfig {
  designSystem?: DesignSystemId;
  providers?: Partial<Record<ContractId, ProviderId>>;
  components?: Partial<Record<ContractId, ImplementationId>>;
  variants?: Partial<Record<ContractId, string>>;
  ux?: Partial<Record<string, string>>;
}

export interface ScreenConfig extends OverrideConfig {}
export interface ComponentConfig extends OverrideConfig {}

export interface EngineConfigV1 {
  version: 1;
  global: OverrideConfig & {
    designSystem: DesignSystemId;
    theme?: ThemeId;
    fontPreset?: string;
  };
  designSystems?: Partial<Record<DesignSystemId, OverrideConfig>>;
  screens?: Record<ScreenId, ScreenConfig>;
  components?: Record<ComponentSlotId, ComponentConfig>;
}

export type ConfigSource = "component" | "screen" | "design-system" | "global" | "fallback";

export interface Resolution<T> {
  value: T;
  source: ConfigSource;
  reason?: string;
}
