import { afterEach, describe, expect, it, vi } from "vitest";
import { backoff, spread } from "@/lib/sync-engine/errors";

afterEach(() => vi.restoreAllMocks());

describe("retry waits are spread out", () => {
  it("adds nothing at the low end and half at the high end", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect([backoff(1000, 0), backoff(1000, 1), backoff(1000, 9)]).toEqual([1000, 2000, 8000]);
    vi.mocked(Math.random).mockReturnValue(0.999999);
    expect([backoff(1000, 0), backoff(1000, 1), backoff(1000, 9)]).toEqual([1500, 3000, 12000]);
  });

  it("sends a crowd back at different moments", () => {
    const waits = Array.from({ length: 1000 }, () => backoff(1000, 0));
    const busiestTenth = Math.max(
      ...[0, 1, 2, 3, 4].map((i) => waits.filter((w) => Math.floor((w - 1000) / 100) === i).length),
    );
    expect(busiestTenth).toBeLessThan(300);
  });

  it("shifts a scheduled sync by at most the given share", () => {
    for (let i = 0; i < 200; i += 1) {
      const wait = spread(900_000, 0.2);
      expect(wait).toBeGreaterThanOrEqual(900_000);
      expect(wait).toBeLessThanOrEqual(1_080_000);
    }
  });
});
