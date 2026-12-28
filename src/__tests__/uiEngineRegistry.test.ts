import { describe, expect, it } from "vitest";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { isProviderCompatible } from "@/lib/ui-engine";

describe("ui-engine registry bootstrap", () => {
  it("registers the three design systems", () => {
    expect([...defaultUiEngineRegistry.designSystems.keys()].sort()).toEqual(["classic", "minimalist", "neobrutalism"]);
  });

  it("declares providers honestly (no fake adapter support)", () => {
    expect(defaultUiEngineRegistry.providers.get("amazecc")?.supportedContracts).toEqual(
      expect.arrayContaining(["button", "badge"]),
    );
    expect(defaultUiEngineRegistry.providers.get("radix")?.supportedContracts).toEqual([]);
    expect(defaultUiEngineRegistry.providers.get("base-ui")?.supportedContracts).toEqual([]);
    expect(isProviderCompatible(defaultUiEngineRegistry, "radix", "button")).toBe(false);
  });

  it("registers button/badge implementations for all DSes", () => {
    expect(defaultUiEngineRegistry.components.get("button:classic.button")?.provider).toBe("amazecc");
    expect(defaultUiEngineRegistry.components.get("badge:minimalist.badge")?.provider).toBe("amazecc");
  });
});
