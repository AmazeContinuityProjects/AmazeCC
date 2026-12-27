import { describe, it, expect } from "vitest";
import { resolveScreen } from "@/lib/designSystem";

describe("hostel screen definition", () => {
  it("gates mess-menu/laundry/outing via feature decisions", () => {
    const disabled = resolveScreen("hostel", "neobrutalism", {
      "mess-menu": { enabled: false },
      laundry: { enabled: false },
      outing: { enabled: false },
    });
    expect(disabled?.features).toEqual(["mess-menu", "laundry", "outing"]);
    expect(disabled?.enabledFeatures).toEqual([]);
  });

  it("resolves hostel for both design systems", () => {
    expect(resolveScreen("hostel", "classic")?.designSystem).toBe("classic");
    expect(resolveScreen("hostel", "neobrutalism")?.primitives).toContain("card");
  });
});
