import {
  createRegistry,
  registerComponentImplementation,
  registerDesignSystem,
  registerProvider,
  registerUxPattern,
} from "./registry";

export function createDefaultUiEngineRegistry() {
  const reg = createRegistry();
  registerDesignSystem(reg, { id: "classic", label: "Classic" });
  registerDesignSystem(reg, { id: "neobrutalism", label: "Neobrutalism" });
  registerDesignSystem(reg, { id: "minimalist", label: "Minimalist / Nostalgic" });

  registerProvider(reg, {
    id: "amazecc",
    label: "AmazeCC (native)",
    supportedContracts: ["button", "badge", "card", "input", "dialog", "sheet", "tabs"],
  });
  // Declared adapters: contract shape only, not a full runtime adapter.
  registerProvider(reg, { id: "radix", label: "Radix Primitives (adapter pending)", supportedContracts: ["dialog"] });
  registerProvider(reg, { id: "base-ui", label: "Base UI (adapter pending)", supportedContracts: [] });

  for (const ds of ["classic", "neobrutalism", "minimalist"] as const) {
    for (const contract of ["button", "badge"] as const) {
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
  }
  registerComponentImplementation(reg, {
    id: "amazecc.dialog",
    contract: "dialog",
    provider: "amazecc",
    label: "AmazeCC dialog (fallback)",
  });

  registerUxPattern(reg, { id: "sidebar.rounded", kind: "navigation", label: "Rounded sidebar" });
  registerUxPattern(reg, { id: "sidebar.modern", kind: "navigation", label: "Modern sidebar" });
  return reg;
}

export const defaultUiEngineRegistry = createDefaultUiEngineRegistry();
