import { describe, expect, it } from "vitest";
import { courseAccent } from "@/lib/courseColors";

describe("courseAccent", () => {
  it("is stable for a course code, whatever the case or spacing", () => {
    expect(courseAccent("BCSE203E")).toBe(courseAccent(" bcse203e "));
  });
  it("spreads different courses over different colours", () => {
    const codes = ["BCSE203E", "BCSE205L", "BCSE304L", "BCSE306L", "BMAT201L", "BFRE101L", "BCHY102N", "BSTS202P"];
    expect(new Set(codes.map(courseAccent)).size).toBeGreaterThanOrEqual(4);
  });
  it("has a colour for an empty code", () => {
    expect(courseAccent("")).toMatch(/^#/);
  });
});

import { assignCourseAccents, COURSE_ACCENTS } from "@/lib/courseColors";

describe("assignCourseAccents", () => {
  it("gives eight courses eight different colours", () => {
    const codes = ["BACSE202", "BACSE203", "BACSE205", "BAECE204", "BAHUM251", "BACSE313", "BAMAT209", "BACSE106"];
    assignCourseAccents(codes);
    expect(new Set(codes.map(courseAccent)).size).toBe(8);
  });

  it("keeps a lab on its theory's colour and does not depend on list order", () => {
    assignCourseAccents(["BACSE202", "BACSE203"]);
    const a = courseAccent("BACSE203");
    expect(courseAccent("BACSE203(L)")).toBe(a);
    assignCourseAccents(["BACSE203", "BACSE202"]);
    expect(courseAccent("BACSE203")).toBe(a);
  });

  it("only uses the eight-colour palette", () => {
    expect(COURSE_ACCENTS).toHaveLength(8);
    expect(COURSE_ACCENTS).toContain(courseAccent("UNKNOWN999"));
  });
});
