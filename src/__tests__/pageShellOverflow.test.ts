import { describe, expect, it } from "vitest";
import { fitActions } from "@/components/custom/shared/primitives/PageShell";

// Icon buttons are 44px with an 8px gap; More is another 44px.
describe("fitActions (header overflow menu)", () => {
  it("keeps every action when they fit", () => {
    expect(fitActions([44, 44, 44], 200, "000")).toBeNull();
  });

  it("folds what does not fit, in order, leaving room for More", () => {
    // 150px: More (44) + two actions (52 each) = 148.
    expect(fitActions([44, 44, 44, 44], 150, "0000")).toEqual([0, 1]);
  });

  it("never folds a pinned action", () => {
    expect(fitActions([44, 44, 44, 44], 150, "0001")).toEqual([0, 3]);
  });

  it("does nothing before the row has a width", () => {
    expect(fitActions([44, 44, 44], 0, "000")).toBeNull();
  });
});
