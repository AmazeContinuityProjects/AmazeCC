import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { resolveScreen } from "@/lib/designSystem";
import { isNavEntryEnabled, getNavGateMap } from "@/lib/navigation/navGating";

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
  });

  it("isNavEntryEnabled hides disabled sub-features per design system", () => {
    expect(isNavEntryEnabled("hostel-mess", "classic", { "mess-menu": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("hostel-mess", "classic", { "mess-menu": { enabled: true } })).toBe(true);
    expect(isNavEntryEnabled("tool-od-hours", "neobrutalism", { "od-tracker": { enabled: false } })).toBe(false);
    expect(isNavEntryEnabled("ds-bus-finder", "neobrutalism", { "bus-finder": { enabled: false } })).toBe(false);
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
