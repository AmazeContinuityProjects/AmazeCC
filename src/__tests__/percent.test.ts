import { describe, expect, it } from "vitest";
import { formatPercent } from "@/lib/percent";

describe("formatPercent", () => {
  it("shows whole numbers, or one decimal place when asked", () => {
    expect(formatPercent(82.47)).toBe("82");
    expect(formatPercent(82.47, true)).toBe("82.4");
    expect(formatPercent(80, true)).toBe("80.0");
  });
  it("never rounds up past the 75% line", () => {
    expect(formatPercent(74.99)).toBe("74");
    expect(formatPercent(74.99, true)).toBe("74.9");
  });
  it("is not thrown off by binary fractions", () => {
    expect(formatPercent((29 / 100) * 100)).toBe("29");
    expect(formatPercent(8.2 * 10, true)).toBe("82.0");
    expect(formatPercent(NaN)).toBe("0");
  });
});
