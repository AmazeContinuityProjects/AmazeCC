"use client";

import type { ReactNode } from "react";
import { ScreenFrame } from "./ScreenFrame";
import { useResolvedScreen } from "./useDesignSystem";
import type { ScreenId } from "./screens";
import { UiScreenProvider } from "@/lib/ui-engine/core/screenContext";

export function GatedScreen({
  screenId,
  featureId,
  fallback = null,
  children,
}: {
  screenId: ScreenId;
  featureId?: string;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const screen = useResolvedScreen(screenId);
  const enabled = featureId
    ? (screen?.enabledFeatures.includes(featureId) ?? true)
    : (screen?.enabledFeatures.length ?? 0) > 0;

  return (
    <UiScreenProvider screenId={screenId}>
      <ScreenFrame screenId={screenId}>{enabled ? children : fallback}</ScreenFrame>
    </UiScreenProvider>
  );
}
