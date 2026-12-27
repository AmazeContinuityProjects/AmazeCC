"use client";

import type { ReactNode } from "react";
import { useResolvedScreen } from "./useDesignSystem";
import type { ScreenId } from "./screens";

/**
 * Declarative screen frame: resolves the screen definition for the current
 * design system and exposes it via data attributes. Screens render their
 * feature blocks inside this frame so the definition drives composition.
 */
export function ScreenFrame({ screenId, children }: { screenId: ScreenId; children: ReactNode }) {
  const screen = useResolvedScreen(screenId);
  return (
    <div
      data-screen={screenId}
      data-design-system={screen?.designSystem ?? "neobrutalism"}
      data-features={(screen?.enabledFeatures ?? []).join(",")}
    >
      {children}
    </div>
  );
}

export function isScreenFeatureEnabled(screen: ReturnType<typeof useResolvedScreen>, featureId: string): boolean {
  if (!screen) return true;
  return screen.enabledFeatures.includes(featureId);
}
