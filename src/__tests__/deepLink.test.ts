import { describe, expect, it } from "vitest";
import { resolveDeepLink } from "../components/custom/header/NavigationTabs";

const IDS = [
  "home",
  "academics",
  "academics-curriculum",
  "academics-grades",
  "tools",
  "tools-marks-predictor",
  "tools-attendance-predictor",
  "tools-qbank",
  "faculty-schedule",
  "calendar",
  "tool-od-hours",
];

describe("deep links", () => {
  it("opens a sub-page named by tab + sub", () => {
    expect(resolveDeepLink("academics", "curriculum", IDS)).toBe("academics-curriculum");
    expect(resolveDeepLink("tools", "marks-predictor", IDS)).toBe("tools-marks-predictor");
    expect(resolveDeepLink("tools", "od-hours", IDS)).toBe("tool-od-hours");
  });
  it("accepts a full id or a friendly alias", () => {
    expect(resolveDeepLink("academics-grades", null, IDS)).toBe("academics-grades");
    expect(resolveDeepLink("grade-predictor", null, IDS)).toBe("tools-marks-predictor");
    expect(resolveDeepLink("predictor", null, IDS)).toBe("tools-marks-predictor");
    expect(resolveDeepLink("skip-plan", null, IDS)).toBe("tools-attendance-predictor");
    expect(resolveDeepLink("calendar", null, IDS)).toBe("calendar");
    // Links saved before Attendance was split into its own pages.
    expect(resolveDeepLink("attendance-calendar", null, IDS)).toBe("calendar");
    expect(resolveDeepLink("attendance", "calendar", IDS)).toBe("calendar");
    expect(resolveDeepLink("attendance", "od", IDS)).toBe("tool-od-hours");
    expect(resolveDeepLink("faculty", null, IDS)).toBe("faculty-schedule");
  });
  it("falls back to the parent page when the sub-page is unknown", () => {
    expect(resolveDeepLink("academics", "nope", IDS)).toBe("academics");
  });
  it("waits (null) when the screen is not available yet", () => {
    expect(resolveDeepLink("academics", "curriculum", ["home"])).toBeNull();
  });
});
