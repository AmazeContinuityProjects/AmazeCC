import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { Provider } from "jotai";
import { useHydrateAtoms } from "jotai/utils";
import { UiScreenProvider } from "@/lib/ui-engine/core/screenContext";
import { useResolvedUxPattern } from "@/lib/designSystem/useResolvedComponent";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { defaultEngineConfig, saveEngineConfig, type EngineConfigV1 } from "@/lib/ui-engine";
import { resolveUxPattern } from "@/lib/ui-engine/core/resolver";
import { createRegistry, registerDesignSystem } from "@/lib/ui-engine/core/registry";
import {
  feedbackContainerPaddingClass,
  isCompactDialogPattern,
  isCompactFeedbackPattern,
  normalizeMobileNavPattern,
  normalizeSidebarPattern,
} from "@/lib/ui-engine/core/uxPatterns";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import FeedbackModal from "@/components/custom/feedback/FeedbackModal";
import { DashboardNavigatorProvider } from "@/components/custom/dashboard/DashboardNavigator";
import { isFeedbackModalOpenAtom } from "@/store/uiAtoms";
import * as posthogModule from "@/lib/posthog";

vi.mock("@/lib/posthog", async () => {
  const actual = await vi.importActual<typeof posthogModule>("@/lib/posthog");
  return {
    ...actual,
    submitPostHogFeedback: vi.fn(() => true),
    sendPostHogSupportTicket: vi.fn(async () => ({ success: true, ticketId: "ticket_123" })),
    resolveCanonicalDistinctId: vi.fn(() => "21BCE0001"),
    startPostHogSessionRecording: vi.fn(() => true),
    stopPostHogSessionRecording: vi.fn(),
    getPostHogSessionReplayUrl: vi.fn(() => "https://shoot.amazecc.com/replay/sess_123"),
    trackModalOpen: vi.fn(),
    trackModalClose: vi.fn(),
    trackModalInteraction: vi.fn(),
  };
});

function ensureLocalStorage() {
  if (typeof localStorage !== "undefined" && typeof localStorage.clear === "function") return;
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
}

function HomeScreenWrapper({ children }: { children: ReactNode }) {
  return <UiScreenProvider screenId="home">{children}</UiScreenProvider>;
}

const scopedUxConfig = (): EngineConfigV1 => {
  const cfg = defaultEngineConfig();
  cfg.global.ux = {
    dialog: "dialog.default",
    feedback: "feedback.default",
    sidebar: "sidebar.rounded",
    "mobile-nav": "mobile-nav.rounded",
  };
  cfg.screens = {
    home: {
      ux: {
        dialog: "dialog.compact",
        feedback: "feedback.compact",
        sidebar: "sidebar.modern",
        "mobile-nav": "mobile-nav.modern",
      },
    },
  };
  return cfg;
};

function HydrateAtoms({ initialValues, children }: { initialValues: any; children: any }) {
  useHydrateAtoms(initialValues);
  return children;
}

beforeEach(() => {
  ensureLocalStorage();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("UX pattern helpers", () => {
  it("normalizes sidebar patterns from registered ids, legacy values, and fallbacks", () => {
    expect(normalizeSidebarPattern("sidebar.modern", "rounded")).toBe("modern");
    expect(normalizeSidebarPattern("modern", "rounded")).toBe("modern");
    expect(normalizeSidebarPattern("sidebar.rounded", "modern")).toBe("rounded");
    expect(normalizeSidebarPattern("rounded", "modern")).toBe("rounded");
    expect(normalizeSidebarPattern(undefined, "rounded")).toBe("rounded");
    expect(normalizeSidebarPattern(undefined, "modern")).toBe("modern");
    expect(normalizeSidebarPattern("unexpected", "modern")).toBe("modern");
    expect(normalizeSidebarPattern("mobile-nav.modern", "rounded")).toBe("rounded");
  });

  it("normalizes mobile-nav patterns from registered ids, legacy values, and fallbacks", () => {
    expect(normalizeMobileNavPattern("mobile-nav.modern", "rounded")).toBe("modern");
    expect(normalizeMobileNavPattern("modern", "rounded")).toBe("modern");
    expect(normalizeMobileNavPattern("mobile-nav.rounded", "modern")).toBe("rounded");
    expect(normalizeMobileNavPattern("rounded", "modern")).toBe("rounded");
    expect(normalizeMobileNavPattern(undefined, "rounded")).toBe("rounded");
    expect(normalizeMobileNavPattern(undefined, "modern")).toBe("modern");
    expect(normalizeMobileNavPattern("unexpected", "rounded")).toBe("rounded");
    expect(normalizeMobileNavPattern("sidebar.modern", "rounded")).toBe("rounded");
  });

  it("detects compact dialog and feedback patterns only for their registered ids", () => {
    expect(isCompactDialogPattern("dialog.compact")).toBe(true);
    expect(isCompactDialogPattern("dialog.default")).toBe(false);
    expect(isCompactDialogPattern(undefined)).toBe(false);
    expect(isCompactDialogPattern("feedback.compact")).toBe(false);

    expect(isCompactFeedbackPattern("feedback.compact")).toBe(true);
    expect(isCompactFeedbackPattern("feedback.default")).toBe(false);
    expect(isCompactFeedbackPattern(undefined)).toBe(false);
    expect(isCompactFeedbackPattern("dialog.compact")).toBe(false);
  });

  it("keeps the default feedback padding and tightens it for compact", () => {
    expect(feedbackContainerPaddingClass(false)).toBe("p-4 sm:p-5");
    expect(feedbackContainerPaddingClass(true)).toBe("p-3 sm:p-4");
  });
});

describe("UX pattern registry honesty", () => {
  it("registers every UX pattern referenced by the app", () => {
    const referenced: [string, string][] = [
      ["sidebar.rounded", "navigation"],
      ["sidebar.modern", "navigation"],
      ["mobile-nav.rounded", "navigation"],
      ["mobile-nav.modern", "navigation"],
      ["dialog.default", "dialog"],
      ["dialog.compact", "dialog"],
      ["feedback.default", "feedback"],
      ["feedback.compact", "feedback"],
    ];

    for (const [id, kind] of referenced) {
      const pattern = defaultUiEngineRegistry.uxPatterns.get(id);
      expect(pattern, `expected ${id} to be registered`).toBeDefined();
      expect(pattern?.kind).toBe(kind);
    }
  });
});

describe("UX pattern resolution precedence and screen overrides", () => {
  const slots = [
    ["dialog", "dialog.default", "dialog.compact"],
    ["feedback", "feedback.default", "feedback.compact"],
    ["sidebar", "sidebar.rounded", "sidebar.modern"],
    ["mobile-nav", "mobile-nav.rounded", "mobile-nav.modern"],
  ] as const;

  it("applies screen overrides inside a UiScreenProvider and global values outside it", () => {
    saveEngineConfig(scopedUxConfig());

    for (const [slot, globalValue, screenValue] of slots) {
      const scoped = renderHook(() => useResolvedUxPattern(slot, globalValue), {
        wrapper: HomeScreenWrapper,
      });
      expect(scoped.result.current.value).toBe(screenValue);
      expect(scoped.result.current.source).toBe("screen");
      scoped.unmount();

      const outside = renderHook(() => useResolvedUxPattern(slot, globalValue));
      expect(outside.result.current.value).toBe(globalValue);
      expect(outside.result.current.source).toBe("global");
      outside.unmount();
    }
  });

  it("resolves component > screen > design-system > global > DS default > fallback", () => {
    const registry = defaultUiEngineRegistry;
    const cfg = defaultEngineConfig();
    // The design-system override is only consulted for the active system,
    // so make neobrutalism active — otherwise the lookup hits designSystems.classic.
    cfg.global.designSystem = "neobrutalism";
    cfg.global.ux = { dialog: "dialog.default" };
    cfg.designSystems = { neobrutalism: { ux: { dialog: "dialog.compact" } } };
    cfg.screens = { home: { ux: { dialog: "dialog.default" } } };
    cfg.components = { "home.hero": { ux: { dialog: "dialog.compact" } } };

    const component = resolveUxPattern(cfg, "dialog", {
      screenId: "home",
      componentId: "home.hero",
      fallback: "dialog.default",
      registry,
    });
    expect(component).toMatchObject({ value: "dialog.compact", source: "component" });

    const screen = resolveUxPattern(cfg, "dialog", {
      screenId: "home",
      fallback: "dialog.default",
      registry,
    });
    expect(screen).toMatchObject({ value: "dialog.default", source: "screen" });

    const designSystem = resolveUxPattern(cfg, "dialog", {
      fallback: "dialog.default",
      registry,
    });
    expect(designSystem).toMatchObject({ value: "dialog.compact", source: "design-system" });

    const globalOnly = defaultEngineConfig();
    globalOnly.global.ux = { dialog: "dialog.default" };
    const globalRes = resolveUxPattern(globalOnly, "dialog", {
      fallback: "dialog.compact",
      registry,
    });
    expect(globalRes).toMatchObject({ value: "dialog.default", source: "global" });

    const dsDefaultRegistry = createRegistry();
    registerDesignSystem(dsDefaultRegistry, {
      id: "custom",
      label: "Custom",
      defaultUx: { dialog: "dialog.compact" },
    });
    const dsDefaultCfg = defaultEngineConfig();
    dsDefaultCfg.global.designSystem = "custom";
    const dsDefault = resolveUxPattern(dsDefaultCfg, "dialog", {
      fallback: "dialog.default",
      registry: dsDefaultRegistry,
    });
    expect(dsDefault).toMatchObject({ value: "dialog.compact", source: "design-system" });

    const fallback = resolveUxPattern(defaultEngineConfig(), "dialog", {
      fallback: "dialog.default",
      registry,
    });
    expect(fallback).toMatchObject({ value: "dialog.default", source: "fallback" });
  });

  it("resolves component-slot overrides through the hook", () => {
    const cfg = defaultEngineConfig();
    cfg.global.ux = { dialog: "dialog.default" };
    cfg.screens = { home: { ux: { dialog: "dialog.default" } } };
    cfg.components = { "home.hero": { ux: { dialog: "dialog.compact" } } };
    saveEngineConfig(cfg);

    const { result } = renderHook(() => useResolvedUxPattern("dialog", "dialog.default", "home.hero"), {
      wrapper: HomeScreenWrapper,
    });
    expect(result.current.value).toBe("dialog.compact");
    expect(result.current.source).toBe("component");
  });

  it("returns the fallback when no config layer provides a pattern", () => {
    saveEngineConfig(defaultEngineConfig());

    const { result } = renderHook(() => useResolvedUxPattern("sidebar", "sidebar.rounded"));
    expect(result.current.value).toBe("sidebar.rounded");
    expect(result.current.source).toBe("fallback");
  });

  it("updates a mounted hook when the engine config event fires", () => {
    saveEngineConfig(defaultEngineConfig());

    const { result } = renderHook(() => useResolvedUxPattern("dialog", "dialog.default"));
    expect(result.current.value).toBe("dialog.default");
    expect(result.current.source).toBe("fallback");

    const next = defaultEngineConfig();
    next.global.ux = { dialog: "dialog.compact" };
    act(() => {
      saveEngineConfig(next);
      window.dispatchEvent(new Event("ui-engine:config"));
    });

    expect(result.current.value).toBe("dialog.compact");
    expect(result.current.source).toBe("global");
  });
});

describe("activeScreenId navigation override resolution", () => {
  it("resolves sidebar/mobile-nav from an explicit screen id and normalizes the result", () => {
    const cfg = defaultEngineConfig();
    cfg.global.ux = { sidebar: "sidebar.rounded", "mobile-nav": "mobile-nav.rounded" };
    cfg.screens = {
      home: { ux: { sidebar: "sidebar.modern", "mobile-nav": "mobile-nav.modern" } },
      attendance: { ux: { sidebar: "sidebar.rounded", "mobile-nav": "mobile-nav.rounded" } },
    };

    const homeSidebar = resolveUxPattern(cfg, "sidebar", {
      screenId: "home",
      fallback: "sidebar.rounded",
      registry: defaultUiEngineRegistry,
    });
    expect(homeSidebar.source).toBe("screen");
    expect(normalizeSidebarPattern(homeSidebar.value, "rounded")).toBe("modern");

    const homeMobile = resolveUxPattern(cfg, "mobile-nav", {
      screenId: "home",
      fallback: "mobile-nav.rounded",
      registry: defaultUiEngineRegistry,
    });
    expect(homeMobile.source).toBe("screen");
    expect(normalizeMobileNavPattern(homeMobile.value, "rounded")).toBe("modern");

    // A screen with an explicit override differing from global resolves to that screen's value.
    const attendanceMobile = resolveUxPattern(cfg, "mobile-nav", {
      screenId: "attendance",
      fallback: "mobile-nav.modern",
      registry: defaultUiEngineRegistry,
    });
    expect(attendanceMobile.source).toBe("screen");
    expect(normalizeMobileNavPattern(attendanceMobile.value, "modern")).toBe("rounded");

    // A screen absent from config falls through to the global value.
    const otherSidebar = resolveUxPattern(cfg, "sidebar", {
      screenId: "libraries",
      fallback: "sidebar.modern",
      registry: defaultUiEngineRegistry,
    });
    expect(otherSidebar.source).toBe("global");
    expect(normalizeSidebarPattern(otherSidebar.value, "modern")).toBe("rounded");
  });

  it("preserves the legacy feature fallback when resolution source is fallback", () => {
    const cfg = defaultEngineConfig();
    const sidebar = resolveUxPattern(cfg, "sidebar", {
      screenId: "home",
      fallback: "sidebar.modern",
      registry: defaultUiEngineRegistry,
    });
    expect(sidebar.source).toBe("fallback");
    const sidebarStyle = sidebar.source === "fallback" ? normalizeSidebarPattern("modern", "rounded") : "rounded";
    expect(sidebarStyle).toBe("modern");

    const mobile = resolveUxPattern(cfg, "mobile-nav", {
      screenId: "home",
      fallback: sidebarStyle,
      registry: defaultUiEngineRegistry,
    });
    expect(mobile.source).toBe("fallback");
    const mobileStyle =
      mobile.source === "fallback" ? sidebarStyle : normalizeMobileNavPattern(mobile.value, sidebarStyle);
    expect(mobileStyle).toBe("modern");
  });
});

describe("DialogContent UX pattern render", () => {
  function renderOpenDialog() {
    return render(
      <Dialog open>
        <DialogContent>Dialog body content</DialogContent>
      </Dialog>,
    );
  }

  it("renders compact dialog styling and attributes for global dialog.compact", () => {
    const cfg = defaultEngineConfig();
    cfg.global.ux = { dialog: "dialog.compact" };
    saveEngineConfig(cfg);

    const { container } = renderOpenDialog();
    const content = container.querySelector('[data-ux-pattern="dialog.compact"]') as HTMLElement | null;
    expect(content).toBeTruthy();
    expect(content?.getAttribute("data-ux-pattern-source")).toBe("global");
    expect(content?.className).toContain("rounded-lg");
    expect(content?.className).toContain("p-4");
    expect(content?.className).toContain("max-w-[92vw]");
    expect(content?.className).not.toContain("rounded-xl");
    expect(screen.getByText("Dialog body content")).toBeTruthy();
  });

  it("keeps default dialog styling when no dialog pattern is configured", () => {
    saveEngineConfig(defaultEngineConfig());

    const { container } = renderOpenDialog();
    const content = container.querySelector('[data-ux-pattern="dialog.default"]') as HTMLElement | null;
    expect(content).toBeTruthy();
    expect(content?.getAttribute("data-ux-pattern-source")).toBe("fallback");
    expect(content?.className).toContain("rounded-xl");
    expect(content?.className).toContain("p-6");
    expect(content?.className).not.toContain("rounded-lg");
  });
});

describe("FeedbackModal UX pattern behavior", () => {
  function renderFeedbackModal() {
    return render(
      <Provider>
        <HydrateAtoms initialValues={[[isFeedbackModalOpenAtom, true]]}>
          <DashboardNavigatorProvider>
            <FeedbackModal />
          </DashboardNavigatorProvider>
        </HydrateAtoms>
      </Provider>,
    );
  }

  it("applies compact density and tighter padding for global feedback.compact", () => {
    const cfg = defaultEngineConfig();
    cfg.global.ux = { feedback: "feedback.compact" };
    saveEngineConfig(cfg);

    renderFeedbackModal();
    const content = document.querySelector('[data-ux-pattern="feedback.compact"]') as HTMLElement | null;
    expect(content).toBeTruthy();
    expect(content?.getAttribute("data-ux-pattern-source")).toBe("global");
    expect(content?.getAttribute("data-density")).toBe("compact");
    expect(content?.className).toBe("p-3 sm:p-4");
    expect(screen.getByText("Feedback")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Submit to PostHog/i })).toBeTruthy();
  });

  it("keeps default density and exactly the historical padding when unconfigured", () => {
    saveEngineConfig(defaultEngineConfig());

    renderFeedbackModal();
    const content = document.querySelector('[data-ux-pattern="feedback.default"]') as HTMLElement | null;
    expect(content).toBeTruthy();
    expect(content?.getAttribute("data-ux-pattern-source")).toBe("fallback");
    expect(content?.getAttribute("data-density")).toBe("default");
    expect(content?.className).toBe("p-4 sm:p-5");
  });
});
