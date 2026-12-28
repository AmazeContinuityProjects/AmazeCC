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
  registerProvider(reg, { id: "radix", label: "Radix Primitives (adapter pending)", supportedContracts: [] });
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
  }

  registerUxPattern(reg, { id: "sidebar.rounded", kind: "navigation", label: "Rounded sidebar" });
  registerUxPattern(reg, { id: "sidebar.modern", kind: "navigation", label: "Modern sidebar" });
  return reg;
}

export const defaultUiEngineRegistry = createDefaultUiEngineRegistry();
