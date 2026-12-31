import { describe, expect, it } from "vitest";
import { SCREEN_VIEW_REGISTRY, defaultEngineConfig, resolveScreenViewVariant } from "@/lib/ui-engine";

describe("ui-engine screenViews resolver", () => {
  it("resolves built-in defaults per design system", () => {
    const config = defaultEngineConfig();
    expect(resolveScreenViewVariant("exams", "view.marks", "classic", config)).toBe("amazecc");
    expect(resolveScreenViewVariant("exams", "view.marks", "neobrutalism", config)).toBe("amazecc");
    expect(resolveScreenViewVariant("exams", "view.marks", "minimalist", config)).toBe("unicc");
    expect(resolveScreenViewVariant("attendance", "view.attendance-classes", "minimalist", config)).toBe("unicc");
  });

  it("lets a definition file mix and match views across shells", () => {
    const config = defaultEngineConfig();
    config.screens = {
      exams: {
        variants: {
          "view.marks": "unicc",
          "view.exam-schedule": "amazecc",
        },
      },
    };
    expect(resolveScreenViewVariant("exams", "view.marks", "classic", config)).toBe("unicc");
    expect(resolveScreenViewVariant("exams", "view.exam-schedule", "minimalist", config)).toBe("amazecc");
    expect(resolveScreenViewVariant("exams", "view.grades", "minimalist", config)).toBe("unicc");
  });

  it("follows screen -> design-system -> global override precedence", () => {
    const config = defaultEngineConfig();
    config.global.variants = { "view.marks": "unicc" };
    config.designSystems = { classic: { variants: { "view.marks": "amazecc" } } };
    expect(resolveScreenViewVariant("exams", "view.marks", "neobrutalism", config)).toBe("unicc");
    expect(resolveScreenViewVariant("exams", "view.marks", "classic", config)).toBe("amazecc");

    config.screens = { exams: { variants: { "view.marks": "custom.ai-marks" } } };
    expect(resolveScreenViewVariant("exams", "view.marks", "classic", config)).toBe("custom.ai-marks");
  });

  it("registers all five screen view slots with metadata", () => {
    expect(SCREEN_VIEW_REGISTRY.map((entry) => entry.slot)).toEqual([
      "view.attendance-classes",
      "view.marks",
      "view.exam-schedule",
      "view.grades",
      "view.settings-overlay",
      "view.transport",
    ]);
  });
});
