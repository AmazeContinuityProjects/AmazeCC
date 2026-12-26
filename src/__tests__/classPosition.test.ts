import { describe, expect, it } from "vitest";
import { classPositionLabel, percentBelow } from "@/lib/classPosition";

describe("class position", () => {
  it("follows the normal curve", () => {
    expect(percentBelow(60, 60, 10)).toBeCloseTo(50, 5);
    expect(percentBelow(70, 60, 10)).toBeCloseTo(84.13, 1);
    expect(percentBelow(40, 60, 10)).toBeCloseTo(2.28, 1);
  });

  it("words the estimate in steps of 5%", () => {
    expect(classPositionLabel(70, 60, 10)).toBe("About top 15% of the class");
    expect(classPositionLabel(61, 60, 10)).toBe("Around the class average");
    expect(classPositionLabel(50, 60, 10)).toBe("About bottom 15% of the class");
    expect(classPositionLabel(99, 60, 5)).toBe("About top 5% of the class");
  });

  it("says nothing without a usable spread", () => {
    expect(classPositionLabel(70, 60, 0)).toBeNull();
    expect(classPositionLabel(Number.NaN, 60, 10)).toBeNull();
  });
});
