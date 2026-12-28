"use client";

import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { useEngineConfig, useSetEngineConfig } from "@/lib/designSystem/useDesignSystem";

export function UiEngineRegistryPanel() {
  const providers = [...defaultUiEngineRegistry.providers.values()];
  const components = [...defaultUiEngineRegistry.components.values()];
  const ux = [...defaultUiEngineRegistry.uxPatterns.values()];
  const engine = useEngineConfig();
  const setEngine = useSetEngineConfig();
  const sidebarUx = engine.global.ux?.sidebar || "sidebar.rounded";

  const setUx = (slot: string, value: string) => {
    setEngine((prev) => {
      const next = structuredClone(prev);
      next.global = { ...next.global, ux: { ...(next.global.ux || {}), [slot]: value } };
      return next;
    });
  };

  return (
    <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
      <div>
        <h3 className="text-sm font-extrabold text-text-heading font-outfit">
          Engine registry (real, declared capabilities)
        </h3>
        <p className="text-xs text-text-muted">
          Registry-driven view. Real runtime adapters: AmazeCC (button/badge/cards+), Plain (button/badge), Radix
          (dialog). Base UI declared pending (not installed).
        </p>
      </div>
      <div className="rounded-xl border border-border-muted p-3 space-y-2">
        <p className="text-xs font-semibold text-text-primary">UX pattern (engine-driven)</p>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span>Sidebar pattern</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={sidebarUx}
            onChange={(e) => setUx("sidebar", e.target.value)}
          >
            {ux
              .filter((p) => p.kind === "navigation")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.id})
                </option>
              ))}
          </select>
        </label>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span>Mobile nav pattern</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={engine.global.ux?.["mobile-nav"] || "mobile-nav.rounded"}
            onChange={(e) => setUx("mobile-nav", e.target.value)}
          >
            {ux
              .filter((p) => p.kind === "navigation" && p.id.startsWith("mobile-nav."))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.id})
                </option>
              ))}
          </select>
        </label>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span>Dialog pattern</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={engine.global.ux?.dialog || "dialog.default"}
            onChange={(e) => setUx("dialog", e.target.value)}
          >
            {ux
              .filter((p) => p.kind === "dialog")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.id})
                </option>
              ))}
          </select>
        </label>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span>Feedback pattern</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={engine.global.ux?.feedback || "feedback.default"}
            onChange={(e) => setUx("feedback", e.target.value)}
          >
            {ux
              .filter((p) => p.kind === "feedback")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.id})
                </option>
              ))}
          </select>
        </label>
        <p className="text-[11px] text-text-muted">
          Source: engine global.ux.sidebar/mobile-nav/dialog/feedback (falls back when unset).
        </p>
      </div>
      <div className="rounded-xl border border-border-muted p-3 space-y-2">
        <p className="text-xs font-semibold text-text-primary">
          Component implementation overrides (global, engine-driven)
        </p>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span className="min-w-[96px]">button provider</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={(engine.global.providers as any)?.button || "__default__"}
            onChange={(e) =>
              setEngine((prev) => {
                const next = structuredClone(prev);
                next.global = { ...next.global, providers: { ...(next.global.providers || {}) } } as any;
                if (e.target.value === "__default__") delete (next.global as any).providers.button;
                else (next.global as any).providers.button = e.target.value;
                return next;
              })
            }
          >
            <option value="__default__">Use DS/default resolution</option>
            {providers
              .filter((p) => (p.supportedContracts || []).includes("button"))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}
                </option>
              ))}
          </select>
        </label>
        <label className="text-xs text-text-muted flex items-center gap-2">
          <span className="min-w-[96px]">badge provider</span>
          <select
            className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
            value={(engine.global.providers as any)?.badge || "__default__"}
            onChange={(e) =>
              setEngine((prev) => {
                const next = structuredClone(prev);
                next.global = { ...next.global, providers: { ...(next.global.providers || {}) } } as any;
                if (e.target.value === "__default__") delete (next.global as any).providers.badge;
                else (next.global as any).providers.badge = e.target.value;
                return next;
              })
            }
          >
            <option value="__default__">Use DS/default resolution</option>
            {providers
              .filter((p) => (p.supportedContracts || []).includes("badge"))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}
                </option>
              ))}
          </select>
        </label>
        {(["button", "badge", "dialog", "tabs", "toggle-group"] as const).map((contract) => {
          const opts = components.filter((c) => c.contract === contract);
          if (!opts.length) return null;
          const value = (engine.global.components as any)?.[contract] || "__default__";
          return (
            <label key={contract} className="text-xs text-text-muted flex items-center gap-2">
              <span className="min-w-[96px]">{contract}</span>
              <select
                className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
                value={value}
                onChange={(e) =>
                  setEngine((prev) => {
                    const next = structuredClone(prev);
                    next.global = { ...next.global, components: { ...(next.global.components || {}) } } as any;
                    if (e.target.value === "__default__") delete (next.global as any).components[contract];
                    else (next.global as any).components[contract] = e.target.value;
                    return next;
                  })
                }
              >
                <option value="__default__">Use DS/default resolution</option>
                {opts.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.provider}:{o.id}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        <p className="text-[11px] text-text-muted">
          Source: engine global.components[contract] (resolver precedence still applies).
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-border-muted p-3">
          <p className="font-semibold text-text-primary mb-2">Providers</p>
          <ul className="space-y-1 text-text-muted">
            {providers.map((p) => (
              <li key={p.id}>
                <span className="font-medium text-text-primary">{p.id}</span> —{" "}
                {p.supportedContracts.length ? p.supportedContracts.join(", ") : "adapter pending"}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border-muted p-3">
          <p className="font-semibold text-text-primary mb-2">Implementations</p>
          <ul className="space-y-1 text-text-muted">
            {components.map((c) => (
              <li key={`${c.contract}:${c.id}`}>
                <span className="font-medium text-text-primary">{c.id}</span> ({c.contract})
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border-muted p-3">
          <p className="font-semibold text-text-primary mb-2">UX patterns</p>
          <ul className="space-y-1 text-text-muted">
            {ux.map((p) => (
              <li key={p.id}>
                <span className="font-medium text-text-primary">{p.id}</span> — {p.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
