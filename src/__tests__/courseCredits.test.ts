import { describe, expect, it } from "vitest";
import { courseCredits } from "../lib/credits";

describe("courseCredits", () => {
  it("adds the lab half to the theory half", () => {
    expect(courseCredits({ theory: { credits: "2.0" }, lab: { credits: "2.0" }, credits: 2 })).toBe(4);
    expect(courseCredits({ theory: { credits: 3 }, lab: { credits: 1 }, credits: 1 })).toBe(4);
  });

  it("keeps a theory-only or lab-only course as it is", () => {
    expect(courseCredits({ theory: { credits: "3.0" }, lab: null })).toBe(3);
    expect(courseCredits({ theory: null, lab: { credits: "1.0" } })).toBe(1);
  });

  it("uses the course's own credits when no half has any, and 0 when nothing is known", () => {
    expect(courseCredits({ theory: { credits: "" }, lab: null, credits: 4 })).toBe(4);
    expect(courseCredits({ theory: {}, lab: {} })).toBe(0);
    expect(courseCredits(null)).toBe(0);
  });
});
