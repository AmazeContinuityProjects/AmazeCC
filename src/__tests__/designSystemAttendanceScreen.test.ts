import { describe, it, expect } from "vitest";
import { resolveScreen } from "@/lib/designSystem";

describe("attendance screen definition", () => {
  it("gates od-tracker via feature decisions", () => {
    const enabled = resolveScreen("attendance", "neobrutalism", { "od-tracker": { enabled: true } });
    const disabled = resolveScreen("attendance", "neobrutalism", { "od-tracker": { enabled: false } });
    expect(enabled?.enabledFeatures).toContain("od-tracker");
    expect(disabled?.enabledFeatures).not.toContain("od-tracker");
    expect(disabled?.features).toContain("od-tracker");
  });

  it("resolves attendance primitives for both design systems", () => {
    const neo = resolveScreen("attendance", "neobrutalism");
    const classic = resolveScreen("attendance", "classic");
    expect(neo?.primitives).toContain("card");
    expect(classic?.primitives).toContain("card");
    expect(neo?.designSystem).toBe("neobrutalism");
    expect(classic?.designSystem).toBe("classic");
  });
});
