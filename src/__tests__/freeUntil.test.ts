import { describe, expect, it } from "vitest";
import { freeUntil, shortClock, type PeriodOption } from "@/lib/freeClassrooms";

const p = (key: string, start: number): PeriodOption => ({
  key,
  start: "",
  end: "",
  label: key,
  startMinutes: start,
  endMinutes: start + 50,
});
const periods = [p("a", 480), p("b", 540), p("c", 600), p("d", 840)];

describe("freeUntil", () => {
  it("stops at the first period the room is taken", () => {
    const busy = new Set(["c:R1", "d:R2"]);
    const out = freeUntil(periods, "a", ["R1", "R2", "R3"], (k, r) => !busy.has(`${k}:${r}`));
    expect(out.get("R1")).toBe("10:00");
    expect(out.get("R2")).toBe("2:00");
    expect(out.get("R3")).toBeNull();
  });

  it("returns nothing for an unknown period", () => {
    expect(freeUntil(periods, "zz", ["R1"], () => true).size).toBe(0);
  });

  it("formats 12-hour clock without am/pm", () => {
    expect(shortClock(720)).toBe("12:00");
    expect(shortClock(1175)).toBe("7:35");
  });
});
