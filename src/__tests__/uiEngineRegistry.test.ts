import { describe, expect, it } from "vitest";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { isProviderCompatible } from "@/lib/ui-engine";

describe("ui-engine registry bootstrap", () => {
  it("registers the three design systems", () => {
    expect([...defaultUiEngineRegistry.designSystems.keys()].sort()).toEqual(["classic", "minimalist", "neobrutalism"]);
  });

  it("declares providers honestly (supported = real runtime adapter/contract)", () => {
    expect(defaultUiEngineRegistry.providers.get("amazecc")?.supportedContracts).toEqual(
      expect.arrayContaining(["button", "badge"]),
    );
    // plain is a real native HTML runtime adapter for button/badge (mixed-provider proof)
    expect(defaultUiEngineRegistry.providers.get("plain")?.supportedContracts).toEqual(["button", "badge"]);
    // radix is a real runtime adapter for dialog/tabs/toggle-group (Radix-backed ui components)
    expect(defaultUiEngineRegistry.providers.get("radix")?.supportedContracts).toEqual([
      "dialog",
      "tabs",
      "toggle-group",
    ]);
    expect(defaultUiEngineRegistry.providers.get("base-ui")?.supportedContracts).toEqual([]);
    expect(isProviderCompatible(defaultUiEngineRegistry, "radix", "button")).toBe(false);
    expect(isProviderCompatible(defaultUiEngineRegistry, "radix", "dialog")).toBe(true);
    expect(isProviderCompatible(defaultUiEngineRegistry, "radix", "tabs")).toBe(true);
    expect(isProviderCompatible(defaultUiEngineRegistry, "plain", "button")).toBe(true);
  });

  it("registers button/badge implementations for all DSes + plain runtime adapter", () => {
    expect(defaultUiEngineRegistry.components.get("button:classic.button")?.provider).toBe("amazecc");
    expect(defaultUiEngineRegistry.components.get("badge:minimalist.badge")?.provider).toBe("amazecc");
    expect(defaultUiEngineRegistry.components.get("dialog:neobrutalism.dialog")?.provider).toBe("radix");
    expect(defaultUiEngineRegistry.components.get("button:plain.button")?.provider).toBe("plain");
    expect(defaultUiEngineRegistry.components.get("badge:plain.badge")?.provider).toBe("plain");
  });
});
