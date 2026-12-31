"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEngineConfig, useSetEngineConfig } from "@/lib/designSystem/useDesignSystem";
import { useUiScreenId } from "@/lib/ui-engine/core/screenContext";
import { resolveImplementation, resolveProvider } from "@/lib/ui-engine/core/resolver";

const DEMO_AMAZECC_SLOT = "demo.button.amazecc";
const DEMO_PLAIN_SLOT = "demo.button.plain";

export function MixedProviderProof() {
  const engine = useEngineConfig();
  const setEngine = useSetEngineConfig();
  const screenId = useUiScreenId();

  const meta = useMemo(() => {
    const a = {
      provider: resolveProvider(engine, "button", { screenId, componentId: DEMO_AMAZECC_SLOT }),
      implementation: resolveImplementation(engine, "button", { screenId, componentId: DEMO_AMAZECC_SLOT }),
    };
    const p = {
      provider: resolveProvider(engine, "button", { screenId, componentId: DEMO_PLAIN_SLOT }),
      implementation: resolveImplementation(engine, "button", { screenId, componentId: DEMO_PLAIN_SLOT }),
    };
    return { a, p };
  }, [engine, screenId]);

  const applyMixed = () => {
    setEngine((prev) => {
      const next = structuredClone(prev);
      next.components = next.components || {};
      next.components[DEMO_AMAZECC_SLOT] = {
        ...(next.components[DEMO_AMAZECC_SLOT] || {}),
        providers: { ...(next.components[DEMO_AMAZECC_SLOT]?.providers || {}), button: "amazecc" },
        components: {
          ...(next.components[DEMO_AMAZECC_SLOT]?.components || {}),
          button: `${next.global.designSystem}.button`,
        },
      };
      next.components[DEMO_PLAIN_SLOT] = {
        ...(next.components[DEMO_PLAIN_SLOT] || {}),
        providers: { ...(next.components[DEMO_PLAIN_SLOT]?.providers || {}), button: "plain" },
        components: { ...(next.components[DEMO_PLAIN_SLOT]?.components || {}), button: "plain.button" },
      };
      return next;
    });
  };

  const reset = () => {
    setEngine((prev) => {
      const next = structuredClone(prev);
      if (next.components) {
        delete next.components[DEMO_AMAZECC_SLOT];
        delete next.components[DEMO_PLAIN_SLOT];
      }
      return next;
    });
  };

  return (
    <div className="mt-4 rounded-xl border border-border-muted bg-surface-secondary/30 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-text-primary">Runtime mixed-provider proof</p>
          <p className="text-xs text-text-muted">
            Same screen, different component slots/providers (real render adapters).
          </p>
        </div>
        <Badge uiSlot="demo.badge.plain" variant="secondary">
          runtime
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={applyMixed}>
          Apply mixed-provider demo
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          Reset demo slots
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border-muted bg-background p-3 space-y-2">
          <p className="text-xs font-semibold text-text-muted">Slot A (AmazeCC)</p>
          <Button uiSlot={DEMO_AMAZECC_SLOT} variant="default">
            AmazeCC provider button
          </Button>
          <p className="text-[11px] text-text-muted">
            provider: <span className="font-mono">{meta.a.provider.value}</span> ({meta.a.provider.source}) · impl:{" "}
            <span className="font-mono">{meta.a.implementation.value}</span> ({meta.a.implementation.source})
          </p>
        </div>
        <div className="rounded-lg border border-border-muted bg-background p-3 space-y-2">
          <p className="text-xs font-semibold text-text-muted">Slot B (Plain adapter)</p>
          <Button uiSlot={DEMO_PLAIN_SLOT} variant="default">
            Plain provider button
          </Button>
          <p className="text-[11px] text-text-muted">
            provider: <span className="font-mono">{meta.p.provider.value}</span> ({meta.p.provider.source}) · impl:{" "}
            <span className="font-mono">{meta.p.implementation.value}</span> ({meta.p.implementation.source})
          </p>
        </div>
      </div>
    </div>
  );
}
