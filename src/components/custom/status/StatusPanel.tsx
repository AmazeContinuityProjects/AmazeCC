"use client";

import buildInfo from "@/data/buildInfo.json";
import { useDesignSystemId, useFeatureDecisions } from "@/lib/designSystem/useDesignSystem";
import { listKnownFeatures } from "@/lib/designSystem";

type BuildInfo = { buildNumber?: string; commitHash?: string; date?: string };

export default function StatusPanel() {
  const designSystem = useDesignSystemId();
  const decisions = useFeatureDecisions();
  const known = listKnownFeatures();
  const enabledCount = known.filter((f) => decisions[f.id]?.enabled ?? f.defaultEnabled).length;
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;
  const info = buildInfo as BuildInfo;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-3" data-feature="status-page">
      <div>
        <h3 className="text-sm font-extrabold text-foreground">Status</h3>
        <p className="text-xs text-muted-foreground">App/runtime status (available in both design systems).</p>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <p className="text-muted-foreground">Design system</p>
          <p className="font-semibold text-foreground">{designSystem}</p>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <p className="text-muted-foreground">Network</p>
          <p className="font-semibold text-foreground">{online ? "Online" : "Offline"}</p>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <p className="text-muted-foreground">Build</p>
          <p className="font-semibold text-foreground">#{info.buildNumber ?? "?"}</p>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <p className="text-muted-foreground">Features enabled</p>
          <p className="font-semibold text-foreground">
            {enabledCount}/{known.length}
          </p>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Commit {info.commitHash ?? "unknown"} - {info.date ?? ""}
      </p>
    </section>
  );
}
