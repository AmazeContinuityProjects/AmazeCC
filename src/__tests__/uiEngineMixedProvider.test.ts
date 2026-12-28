import { describe, expect, it } from "vitest";
import { defaultEngineConfig, resolveImplementation, resolveProvider } from "@/lib/ui-engine";

describe("ui-engine mixed-provider same-screen proof (P3)", () => {
  it("resolves different providers for different contracts on the same screen", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.global.providers = { button: "amazecc", dialog: "radix" };
    cfg.screens = {
      home: {
        providers: { dialog: "radix", button: "amazecc" },
        components: { button: "neobrutalism.button", dialog: "neobrutalism.dialog" },
      },
    };

    const button = resolveProvider(cfg, "button", { screenId: "home" });
    const dialog = resolveProvider(cfg, "dialog", { screenId: "home" });
    const buttonImpl = resolveImplementation(cfg, "button", { screenId: "home" });
    const dialogImpl = resolveImplementation(cfg, "dialog", { screenId: "home" });

    expect(button.value).toBe("amazecc");
    expect(dialog.value).toBe("radix");
    expect(buttonImpl.value).toBe("neobrutalism.button");
    expect(dialogImpl.value).toBe("neobrutalism.dialog");
  });
});
