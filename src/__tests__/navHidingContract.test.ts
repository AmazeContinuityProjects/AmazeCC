import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { resolveScreen } from "@/lib/designSystem";
import type { FeatureDecisionMap } from "@/lib/designSystem/features";
import { isNavEntryEnabled, getNavGateMap, normalizeCommandNavId } from "@/lib/navigation/navGating";

describe("nav hiding contract (sub-feature/route coverage)", () => {
  it("shared gate map covers key sub-feature/route nav ids", () => {
    const map = getNavGateMap();
    expect(map["hostel-mess"]).toEqual({ screenId: "hostel", featureId: "mess-menu" });
    expect(map["hostel-laundry"]).toEqual({ screenId: "hostel", featureId: "laundry" });
    expect(map["hostel-leave"]).toEqual({ screenId: "hostel", featureId: "outing" });
    expect(map["tool-od-hours"]).toEqual({ screenId: "attendance", featureId: "od-tracker" });
    expect(map["ds-bus-finder"]).toEqual({ screenId: "transport", featureId: "bus-finder" });
    expect(map["student-report"]).toEqual({ screenId: "more", featureId: "more-hub" });
    expect(map["help-feedback"]).toEqual({ screenId: "feedback", featureId: "feedback" });
    expect(map["hostel-panel"]).toEqual({ screenId: "hostel" });
    expect(map["hostel-overview"]).toEqual({ screenId: "hostel" });
    expect(map["hostel-counselling"]).toEqual({ screenId: "hostel" });
    expect(map["academics-schedule"]).toEqual({ screenId: "attendance" });
    expect(map["academics-grades"]).toEqual({ screenId: "exams" });
    expect(map["tool-grades-modal"]).toEqual({ screenId: "exams" });
    expect(map["clubs"]).toEqual({ screenId: "clubs", featureId: "club-hub" });
    expect(map["events"]).toEqual({ screenId: "events", featureId: "event-list" });
    expect(map["home"]).toEqual({ screenId: "home" });
  });

  it("normalizes registry command IDs and gates them by feature decisions", () => {
    expect(normalizeCommandNavId("registry-payments")).toBe("payments");
    expect(normalizeCommandNavId("registry-tool-od-hours")).toBe("tool-od-hours");
    expect(normalizeCommandNavId("tool-feedback-status")).toBe("tool-feedback-status");

    const decisions: FeatureDecisionMap = {
      payments: { enabled: false },
      "od-tracker": { enabled: false },
      feedback: { enabled: false },
    };
    expect(isNavEntryEnabled(normalizeCommandNavId("registry-payments"), "neobrutalism", decisions)).toBe(false);
    expect(isNavEntryEnabled(normalizeCommandNavId("registry-tool-od-hours"), "neobrutalism", decisions)).toBe(false);
    expect(isNavEntryEnabled(normalizeCommandNavId("registry-help-feedback"), "neobrutalism", decisions)).toBe(false);
    // enabled case
    expect(
      isNavEntryEnabled(normalizeCommandNavId("registry-payments"), "neobrutalism", {
        payments: { enabled: true },
      }),
    ).toBe(true);
  });

  it("isNavEntryEnabled hides disabled sub-features per design system", () => {
    expect(isNavEntryEnabled("hostel-mess", "classic", { "mess-menu": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("hostel-mess", "classic", { "mess-menu": { enabled: true } })).toBe(true);
    expect(isNavEntryEnabled("tool-od-hours", "neobrutalism", { "od-tracker": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("ds-bus-finder", "neobrutalism", { "bus-finder": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("ds-transport-reg", "neobrutalism", { "bus-finder": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("tool-feedback-status", "classic", { feedback: { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("clubs", "neobrutalism", { "club-hub": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("clubs", "neobrutalism", { "club-hub": { enabled: true } })).toBe(true);
    expect(isNavEntryEnabled("events", "classic", { "event-list": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("events", "classic", { "event-list": { enabled: true } })).toBe(true);
    expect(
      isNavEntryEnabled("home", "neobrutalism", {
        "upcoming-classes": { enabled: false },
        "attendance-summary": { enabled: false },
        tasks: { enabled: false },
        "quick-actions": { enabled: false },
        games: { enabled: false },
      }),
    ).toBe(false);
    expect(isNavEntryEnabled("home", "classic", { "quick-actions": { enabled: false } })).toBe(true);
    // acad-circulars mapped to attendance screen (no featureId) - hidden only when whole screen has no enabled features
    expect(isNavEntryEnabled("acad-circulars", "classic", { "course-list": { enabled: false } })).toBe(true);
    expect(
      isNavEntryEnabled("acad-circulars", "classic", {
        "course-list": { enabled: false },
        "od-tracker": { enabled: false },
        calendar: { enabled: false },
        "day-detail": { enabled: false },
      }),
    ).toBe(false);
    // unknown ids fail open
    expect(isNavEntryEnabled("unknown-id", "classic", {})).toBe(true);
  });

  it("NavigationTabs and AppLibraryPortal use the shared gating helper", () => {
    const nav = fs.readFileSync(path.resolve(process.cwd(), "src/components/custom/header/NavigationTabs.tsx"), "utf8");
    const lib = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/custom/header/AppLibraryPortal.tsx"),
      "utf8",
    );
    expect(nav).toContain("isNavEntryEnabled");
    expect(nav).toContain("isScreenNavEnabled(e.id)");
    expect(lib).toContain("isNavEntryEnabled");
    expect(lib).toContain("navEnabled(e.id)");
  });

  it("disabled sub-feature decisions hide corresponding screen features", () => {
    const hostel = resolveScreen("hostel", "classic", { "mess-menu": { enabled: false } });
    expect(hostel?.enabledFeatures).not.toContain("mess-menu");
    expect(hostel?.enabledFeatures).toContain("laundry");

    const attendance = resolveScreen("attendance", "neobrutalism", { "od-tracker": { enabled: false } });
    expect(attendance?.enabledFeatures).not.toContain("od-tracker");

    const transport = resolveScreen("transport", "classic", { "bus-finder": { enabled: false } });
    expect(transport?.enabledFeatures).not.toContain("bus-finder");
  });
});
