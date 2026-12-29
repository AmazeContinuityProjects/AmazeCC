"use client";

import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { useEngineConfig, useSetEngineConfig } from "@/lib/designSystem/useDesignSystem";
import { resolveImplementation, resolveProvider, resolveUxPattern } from "@/lib/ui-engine/core/resolver";
import { uxPatternOptionsForSlot, type UxSlotKind } from "@/lib/ui-engine/core/settingsHelpers";

const UX_SLOTS: { slot: UxSlotKind; label: string; fallback: string }[] = [
  { slot: "sidebar", label: "Sidebar pattern", fallback: "sidebar.rounded" },
  { slot: "mobile-nav", label: "Mobile nav pattern", fallback: "mobile-nav.rounded" },
  { slot: "dialog", label: "Dialog pattern", fallback: "dialog.default" },
  { slot: "feedback", label: "Feedback pattern", fallback: "feedback.default" },
];

export function UiEngineRegistryPanel() {
  const providers = [...defaultUiEngineRegistry.providers.values()];
  const components = [...defaultUiEngineRegistry.components.values()];
  const ux = [...defaultUiEngineRegistry.uxPatterns.values()];
  const engine = useEngineConfig();
  const setEngine = useSetEngineConfig();
  const contracts = [...new Set(components.map((c) => c.contract))];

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
          Registry-driven view. Real runtime adapters: AmazeCC native (button/badge/card/input/separator/skeleton),
          Plain HTML (button/badge), Radix (dialog/sheet/tabs/toggle-group). Base UI is declared pending (no runtime
          adapter).
        </p>
      </div>
      <div className="rounded-xl border border-border-muted p-3 space-y-3">
        <p className="text-xs font-semibold text-text-primary">UX pattern (engine-driven)</p>
        {UX_SLOTS.map(({ slot, label, fallback }) => {
          const resolved = resolveUxPattern(engine, slot, {
            registry: defaultUiEngineRegistry,
            fallback,
          });
          return (
            <div key={slot} className="space-y-1">
              <label className="text-xs text-text-muted flex items-center gap-2">
                <span>{label}</span>
                <select
                  className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
                  value={engine.global.ux?.[slot] || fallback}
                  onChange={(e) => setUx(slot, e.target.value)}
                >
                  {uxPatternOptionsForSlot(defaultUiEngineRegistry, slot).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <p
                className="text-[11px] text-text-muted"
                data-ux-slot={slot}
                data-ux-source={resolved.source}
                data-ux-effective={resolved.value}
              >
                Effective: {resolved.value} (source: {resolved.source})
              </p>
            </div>
          );
        })}
        <p className="text-[11px] text-text-muted">
          Source: engine global.ux.sidebar/mobile-nav/dialog/feedback (falls back when unset).
        </p>
      </div>
      <div className="rounded-xl border border-border-muted p-3 space-y-2">
        <p className="text-xs font-semibold text-text-primary">
          Component implementation overrides (global, engine-driven)
        </p>
        {contracts.map((contract) => {
          const compatibleProviders = providers.filter((p) => (p.supportedContracts || []).includes(contract));
          if (compatibleProviders.length < 2) return null;
          return (
            <label key={`${contract}-provider`} className="text-xs text-text-muted flex items-center gap-2">
              <span className="min-w-[96px]">{contract} provider</span>
              <select
                className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
                value={engine.global.providers?.[contract] || "__default__"}
                onChange={(e) => {
                  const value = e.target.value;
                  setEngine((prev) => {
                    const next = structuredClone(prev);
                    const nextProviders = { ...(next.global.providers ?? {}) };
                    if (value === "__default__") delete nextProviders[contract];
                    else nextProviders[contract] = value;
                    next.global = { ...next.global, providers: nextProviders };
                    return next;
                  });
                }}
              >
                <option value="__default__">Use DS/default resolution</option>
                {compatibleProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        {contracts.map((contract) => {
          const providerResolved = resolveProvider(engine, contract, {
            registry: defaultUiEngineRegistry,
          });
          const opts = components.filter((c) => {
            if (c.contract !== contract) return false;
            const provider = defaultUiEngineRegistry.providers.get(c.provider);
            return !!provider && (provider.supportedContracts || []).includes(contract);
          });
          const matchingProviderOpts = opts.filter((o) => o.provider === providerResolved.value);
          const visibleOpts = matchingProviderOpts.length > 0 ? matchingProviderOpts : opts;
          if (!visibleOpts.length) return null;
          const implementationResolved = resolveImplementation(engine, contract, {
            registry: defaultUiEngineRegistry,
          });
          return (
            <div key={contract} className="space-y-1">
              <label className="text-xs text-text-muted flex items-center gap-2">
                <span className="min-w-[96px]">{contract}</span>
                <select
                  className="rounded-md border border-border-muted bg-surface px-2 py-1 text-xs text-text-primary"
                  value={engine.global.components?.[contract] || "__default__"}
                  onChange={(e) => {
                    const value = e.target.value;
                    setEngine((prev) => {
                      const next = structuredClone(prev);
                      const nextComponents = { ...(next.global.components ?? {}) };
                      if (value === "__default__") delete nextComponents[contract];
                      else nextComponents[contract] = value;
                      next.global = { ...next.global, components: nextComponents };
                      return next;
                    });
                  }}
                >
                  <option value="__default__">Use DS/default resolution</option>
                  {visibleOpts.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.provider}:{o.id}
                    </option>
                  ))}
                </select>
              </label>
              <p
                className="text-[11px] text-text-muted"
                data-contract={contract}
                data-provider-source={providerResolved.source}
                data-implementation-source={implementationResolved.source}
              >
                Effective: {providerResolved.value} -&gt; {implementationResolved.value} (sources:{" "}
                {providerResolved.source}, {implementationResolved.source})
              </p>
            </div>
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
                <span className="font-medium text-text-primary">{p.id}</span> ??"{" "}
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
                <span className="font-medium text-text-primary">{p.id}</span> ??" {p.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
