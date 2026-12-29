import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useUiScreenId } from "@/lib/ui-engine/core/screenContext";
import { useResolvedComponentMeta, useResolvedUxPattern } from "@/lib/designSystem/useResolvedComponent";
import { defaultEngineConfig, saveEngineConfig } from "@/lib/ui-engine";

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

function Probe({ uiSlot = "home.primary" }: { uiSlot?: string }) {
  const screenId = useUiScreenId();
  const meta = useResolvedComponentMeta("button", uiSlot);
  const dialogUx = useResolvedUxPattern("dialog", "dialog.default");
  return (
    <div
      data-testid="probe"
      data-screen-ctx={screenId ?? "none"}
      data-provider={meta.provider.value}
      data-provider-source={meta.provider.source}
      data-implementation={meta.implementation.value}
      data-ux={dialogUx.value}
      data-ux-source={dialogUx.source}
    />
  );
}

describe("ScreenFrame screen context + per-screen engine overrides", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("provides the screen id to descendants", () => {
    render(
      <ScreenFrame screenId="home">
        <Probe />
      </ScreenFrame>,
    );
    expect(screen.getByTestId("probe").getAttribute("data-screen-ctx")).toBe("home");
  });

  it("applies screen-level provider, implementation, and UX overrides inside ScreenFrame", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.screens = {
      home: {
        providers: { button: "plain" },
        components: { button: "plain.button" },
        ux: { dialog: "dialog.compact" },
      },
    };
    saveEngineConfig(cfg);

    render(
      <ScreenFrame screenId="home">
        <Probe />
      </ScreenFrame>,
    );
    const probe = screen.getByTestId("probe");
    expect(probe.getAttribute("data-provider")).toBe("plain");
    expect(probe.getAttribute("data-provider-source")).toBe("screen");
    expect(probe.getAttribute("data-implementation")).toBe("plain.button");
    expect(probe.getAttribute("data-ux")).toBe("dialog.compact");
    expect(probe.getAttribute("data-ux-source")).toBe("screen");
  });

  it("applies component-slot overrides on top of the screen context", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "neobrutalism";
    cfg.components = {
      "home.primary": {
        providers: { button: "plain" },
        components: { button: "plain.button" },
      },
    };
    saveEngineConfig(cfg);

    render(
      <ScreenFrame screenId="home">
        <Probe uiSlot="home.primary" />
      </ScreenFrame>,
    );
    const probe = screen.getByTestId("probe");
    expect(probe.getAttribute("data-provider")).toBe("plain");
    expect(probe.getAttribute("data-provider-source")).toBe("component");
    expect(probe.getAttribute("data-implementation")).toBe("plain.button");
  });

  it("falls back to global/default resolution outside a ScreenFrame", () => {
    const cfg = defaultEngineConfig();
    cfg.global.designSystem = "classic";
    saveEngineConfig(cfg);

    render(<Probe />);
    const probe = screen.getByTestId("probe");
    expect(probe.getAttribute("data-screen-ctx")).toBe("none");
    expect(probe.getAttribute("data-provider")).toBe("amazecc");
    expect(probe.getAttribute("data-implementation")).toBe("classic.button");
    expect(probe.getAttribute("data-ux")).toBe("dialog.default");
    expect(probe.getAttribute("data-ux-source")).toBe("fallback");
  });
});
