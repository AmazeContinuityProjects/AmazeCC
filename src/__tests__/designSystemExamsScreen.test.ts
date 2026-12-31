import { describe, it, expect } from "vitest";
import { resolveScreen } from "@/lib/designSystem";

describe("exams screen definition", () => {
  it("gates exam-schedule and grade-calculator via feature decisions", () => {
    const disabled = resolveScreen("exams", "neobrutalism", {
      "exam-schedule": { enabled: false },
      "grade-calculator": { enabled: false },
    });
    expect(disabled?.features).toContain("exam-schedule");
    expect(disabled?.enabledFeatures).not.toContain("exam-schedule");
    expect(disabled?.enabledFeatures).not.toContain("grade-calculator");
    expect(disabled?.enabledFeatures).toContain("marks");
  });

  it("resolves exams for both design systems", () => {
    const neo = resolveScreen("exams", "neobrutalism");
    const classic = resolveScreen("exams", "classic");
    expect(neo?.primitives).toContain("dialog");
    expect(classic?.designSystem).toBe("classic");
  });
});
