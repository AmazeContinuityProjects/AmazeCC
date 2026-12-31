import type { ContractId, ProviderId } from "./contracts";
import {
  createRegistry,
  registerComponentImplementation,
  registerDesignSystem,
  registerProvider,
  registerUxPattern,
} from "./registry";

const defaultProviders: Partial<Record<ContractId, ProviderId>> = {
  button: "amazecc",
  badge: "amazecc",
  card: "amazecc",
  input: "amazecc",
  separator: "amazecc",
  skeleton: "amazecc",
  dialog: "radix",
  sheet: "radix",
  tabs: "radix",
  "toggle-group": "radix",
};

export function createDefaultUiEngineRegistry() {
  const reg = createRegistry();
  registerDesignSystem(reg, {
    id: "classic",
    label: "Classic",
    defaultProviders: { ...defaultProviders },
  });
  registerDesignSystem(reg, {
    id: "neobrutalism",
    label: "Neobrutalism",
    defaultProviders: { ...defaultProviders },
  });
  registerDesignSystem(reg, {
    id: "minimalist",
    label: "Minimalist / Nostalgic",
    defaultProviders: { ...defaultProviders },
  });

  registerProvider(reg, {
    id: "amazecc",
    label: "AmazeCC (native)",
    supportedContracts: ["button", "badge", "card", "input", "separator", "skeleton"],
  });
  // Real minimal runtime adapter (plain/native HTML) for composition proof.
  registerProvider(reg, {
    id: "plain",
    label: "Plain HTML (native adapter)",
    supportedContracts: ["button", "badge"],
  });
  // Real runtime adapters: Radix-backed UI primitives
  registerProvider(reg, {
    id: "radix",
    label: "Radix Primitives (runtime)",
    supportedContracts: ["dialog", "sheet", "tabs", "toggle-group"],
  });
  registerProvider(reg, { id: "base-ui", label: "Base UI (adapter pending)", supportedContracts: [] });

  for (const ds of ["classic", "neobrutalism", "minimalist"] as const) {
    for (const contract of ["button", "badge", "card", "input", "separator", "skeleton"] as const) {
      registerComponentImplementation(reg, {
        id: `${ds}.${contract}`,
        contract,
        provider: "amazecc",
        label: `${ds} ${contract}`,
      });
    }
    registerComponentImplementation(reg, {
      id: `${ds}.dialog`,
      contract: "dialog",
      provider: "radix",
      label: `${ds} dialog (radix-backed)`,
    });
    registerComponentImplementation(reg, {
      id: `${ds}.sheet`,
      contract: "sheet",
      provider: "radix",
      label: `${ds} sheet (radix-backed)`,
    });
    for (const contract of ["tabs", "toggle-group"] as const) {
      registerComponentImplementation(reg, {
        id: `${ds}.${contract}`,
        contract,
        provider: "radix",
        label: `${ds} ${contract} (radix-backed)`,
      });
    }
  }
  registerComponentImplementation(reg, {
    id: "plain.button",
    contract: "button",
    provider: "plain",
    label: "Plain button (native adapter)",
  });
  registerComponentImplementation(reg, {
    id: "plain.badge",
    contract: "badge",
    provider: "plain",
    label: "Plain badge (native adapter)",
  });
  registerComponentImplementation(reg, {
    id: "radix.tabs",
    contract: "tabs",
    provider: "radix",
    label: "Radix tabs (runtime)",
  });
  registerComponentImplementation(reg, {
    id: "radix.toggle-group",
    contract: "toggle-group",
    provider: "radix",
    label: "Radix toggle-group (runtime)",
  });

  registerUxPattern(reg, { id: "sidebar.rounded", kind: "navigation", label: "Rounded sidebar" });
  registerUxPattern(reg, { id: "sidebar.modern", kind: "navigation", label: "Modern sidebar" });
  registerUxPattern(reg, { id: "mobile-nav.rounded", kind: "navigation", label: "Rounded mobile nav" });
  registerUxPattern(reg, { id: "mobile-nav.modern", kind: "navigation", label: "Modern mobile nav" });
  registerUxPattern(reg, { id: "dialog.default", kind: "dialog", label: "Default dialog" });
  registerUxPattern(reg, { id: "dialog.compact", kind: "dialog", label: "Compact dialog" });
  registerUxPattern(reg, { id: "feedback.default", kind: "feedback", label: "Default feedback" });
  registerUxPattern(reg, { id: "feedback.compact", kind: "feedback", label: "Compact feedback" });
  return reg;
}

export const defaultUiEngineRegistry = createDefaultUiEngineRegistry();
