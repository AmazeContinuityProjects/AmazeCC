import { describe, expect, it } from "vitest";
import { arcPosition, F_ARC_SHARE } from "@/components/custom/exams/marks-predictor/GradeMeterGauge";

describe("grade meter arc", () => {
  it("gives the F band a fixed share and the passing grades the rest", () => {
    expect(arcPosition(0, 50)).toBe(0);
    expect(arcPosition(50, 50)).toBe(F_ARC_SHARE);
    expect(arcPosition(100, 50)).toBe(100);
    // 75 is halfway through the passing range.
    expect(arcPosition(75, 50)).toBeCloseTo(F_ARC_SHARE + (100 - F_ARC_SHARE) / 2);
  });

  it("keeps a plain scale when there is no F band", () => {
    expect(arcPosition(42, 0)).toBe(42);
  });
});
