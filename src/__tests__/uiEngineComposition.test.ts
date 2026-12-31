import { describe, expect, it } from "vitest";
import {
  defaultEngineConfig,
  getCustomScreen,
  getCustomScreens,
  isScreenComponentEnabled,
  resolveShellNavigationMode,
  resolveShellSettingsMode,
  resolveShellSlot,
  resolveShellStatsMode,
  type ComposableEngineConfig,
} from "@/lib/ui-engine";

describe("ui-engine composition (shell slots, component toggles, custom screens)", () => {
  it("resolves default shell slots per design system", () => {
    const config = defaultEngineConfig();
    expect(resolveShellSlot("shell.navigation", "minimalist", config)).toBe("unicc-header");
    expect(resolveShellSlot("shell.stats-strip", "minimalist", config)).toBe("unicc-stats");
    expect(resolveShellSlot("shell.settings", "minimalist", config)).toBe("unicc-overlay");

    expect(resolveShellSlot("shell.navigation", "classic", config)).toBe("amazecc-sidebar");
    expect(resolveShellSlot("shell.stats-strip", "classic", config)).toBe("amazecc-stats");
    expect(resolveShellSlot("shell.settings", "classic", config)).toBe("full-page");
  });

  it("lets a definition file mix shell navigation and stat cards across shells", () => {
    const config = defaultEngineConfig();
    config.designSystems = {
      minimalist: {
        variants: {
          "shell.navigation": "amazecc-bottom-nav",
          "shell.stats-strip": "amazecc-stats",
        },
      },
      classic: {
        variants: {
          "shell.navigation": "unicc-header",
          "shell.stats-strip": "none",
        },
      },
    };
    expect(resolveShellSlot("shell.navigation", "minimalist", config)).toBe("amazecc-bottom-nav");
    expect(resolveShellSlot("shell.stats-strip", "minimalist", config)).toBe("amazecc-stats");
    expect(resolveShellSlot("shell.navigation", "classic", config)).toBe("unicc-header");
    expect(resolveShellSlot("shell.stats-strip", "classic", config)).toBe("none");
  });

  it("normalizes shell slot values into rendered chrome modes", () => {
    expect(resolveShellNavigationMode("unicc-header", "classic")).toBe("unicc-header");
    expect(resolveShellNavigationMode("amazecc-sidebar", "minimalist")).toBe("sidebar");
    expect(resolveShellNavigationMode("amazecc-bottom-nav", "minimalist")).toBe("bottom-nav");
    expect(resolveShellNavigationMode("unknown", "unicc")).toBe("unicc-header");
    expect(resolveShellNavigationMode("unknown", "classic")).toBe("sidebar");

    expect(resolveShellStatsMode("unicc-stats")).toBe("unicc");
    expect(resolveShellStatsMode("amazecc-stats")).toBe("amazecc");
    expect(resolveShellStatsMode("none")).toBe("none");

    expect(resolveShellSettingsMode("unicc-overlay")).toBe("overlay");
    expect(resolveShellSettingsMode("full-page")).toBe("full-page");
  });

  it("toggles individual components per screen with screen -> ds -> global cascade", () => {
    const config: ComposableEngineConfig = {
      ...defaultEngineConfig(),
      global: { ...defaultEngineConfig().global, features: { "od-card": false, "feedback-card": true } },
      designSystems: { minimalist: { features: { "od-card": true } } },
      screens: { attendance: { features: { "predictor-btn": false } } },
    };

    expect(isScreenComponentEnabled("attendance", "od-card", "classic", config)).toBe(false);
    expect(isScreenComponentEnabled("attendance", "od-card", "minimalist", config)).toBe(true);
    expect(isScreenComponentEnabled("attendance", "predictor-btn", "minimalist", config)).toBe(false);
    expect(isScreenComponentEnabled("home", "feedback-card", "classic", config)).toBe(true);
    expect(isScreenComponentEnabled("home", "unknown-widget", "classic", config)).toBe(true);
  });

  it("reads AI/student-composed custom screens borrowing blocks from multiple screens", () => {
    const config: ComposableEngineConfig = {
      ...defaultEngineConfig(),
      customScreens: {
        focus: {
          id: "focus",
          label: "Focus Board",
          blocks: [
            { sourceScreen: "attendance", componentId: "day-cards", variant: "unicc" },
            { sourceScreen: "exams", componentId: "marks-grid", variant: "unicc" },
            { sourceScreen: "transport", componentId: "route-cards", variant: "unicc" },
          ],
        },
      },
    };
    expect(getCustomScreens(config)).toHaveLength(1);
    const screen = getCustomScreen("focus", config);
    expect(screen?.blocks.map((b) => `${b.sourceScreen}:${b.componentId}`)).toEqual([
      "attendance:day-cards",
      "exams:marks-grid",
      "transport:route-cards",
    ]);
  });
});
