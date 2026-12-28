"use client";

import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";

export function UiEngineRegistryPanel() {
  const providers = [...defaultUiEngineRegistry.providers.values()];
  const components = [...defaultUiEngineRegistry.components.values()];
  const ux = [...defaultUiEngineRegistry.uxPatterns.values()];
  return (
    <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
      <div>
        <h3 className="text-sm font-extrabold text-text-heading font-outfit">
          Engine registry (real, declared capabilities)
        </h3>
        <p className="text-xs text-text-muted">
          Registry-driven view. Only AmazeCC button/badge adapters are wired; Radix/Base UI are declared pending (no
          fake runtime support).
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
