import { describe, expect, it } from "vitest";
import { createDefaultUiEngineRegistry, defaultEngineConfig } from "@/lib/ui-engine";
import { resolveImplementation } from "@/lib/ui-engine/core/resolver";

describe("provider/implementation compatibility (D76)", () => {
  it("falls back with reason when implementation provider does not match resolved provider", () => {
    const reg = createDefaultUiEngineRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    // Provider resolves to amazecc (default), but implementation is plain.button (provider "plain").
    cfg.global.components = { button: "plain.button" };

    const resolved = resolveImplementation(cfg, "button", { registry: reg });

    expect(resolved.value).toBe("neobrutalism.button");
    expect(resolved.source).toBe("fallback");
    expect(resolved.reason).toContain("plain.button");
    expect(resolved.reason).toContain("does not match resolved provider");
    expect(resolved.reason).toContain("amazecc");
  });

  it("resolves plain provider to plain.button implementation when provider context is plain", () => {
    const reg = createDefaultUiEngineRegistry();
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.global.providers = { button: "plain" };

    const resolved = resolveImplementation(cfg, "button", { registry: reg });

    expect(resolved.value).toBe("plain.button");
    expect(resolved.source).toBe("fallback");
  });

  it("keeps no-registry implementation resolution behavior unchanged", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";
    cfg.global.components = { button: "plain.button" };

    const resolved = resolveImplementation(cfg, "button");

    // No registry: accept configured implementation as before.
    expect(resolved.value).toBe("plain.button");
    expect(resolved.source).toBe("global");
  });
});
