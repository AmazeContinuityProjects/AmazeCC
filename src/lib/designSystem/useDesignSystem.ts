"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  applyDesignSystem,
  applyFontPreset,
  getDesignSystem,
  getFontPreset,
  setDesignSystem,
  setFontPreset,
  type FontPresetId,
} from "./registry";
import type { DesignSystemId } from "./types";
import {
  getFeatureDecisions,
  getFeatureVariant,
  setFeatureDecision,
  type FeatureDecision,
  type FeatureDecisionMap,
} from "./features";
import { resolveScreen } from "./engine";
import type { ScreenId } from "./screens";

const DS_EVENT = "design-system:change";
const FD_EVENT = "design-system:features";
const FONT_EVENT = "design-system:font";
const EMPTY_FEATURE_DECISIONS: FeatureDecisionMap = Object.freeze({}) as FeatureDecisionMap;

function subscribeDesignSystem(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(DS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(DS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function subscribeFeatures(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(FD_EVENT, cb);
  window.addEventListener(DS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(FD_EVENT, cb);
    window.removeEventListener(DS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useDesignSystemId(): DesignSystemId {
  return useSyncExternalStore(subscribeDesignSystem, getDesignSystem, () => "neobrutalism");
}

export function useFeatureDecisions(): FeatureDecisionMap {
  return useSyncExternalStore(
    subscribeFeatures,
    () => getFeatureDecisions(),
    () => EMPTY_FEATURE_DECISIONS,
  );
}

export function useSetDesignSystem() {
  return useCallback((id: DesignSystemId) => {
    setDesignSystem(id);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(DS_EVENT));
  }, []);
}

export function useSetFeatureDecision() {
  return useCallback((featureId: string, decision: FeatureDecision, designSystemId?: DesignSystemId) => {
    setFeatureDecision(featureId, decision, designSystemId);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(FD_EVENT));
  }, []);
}

/** Resolve a screen definition for the current design system + feature decisions. */
export function useResolvedScreen(screenId: ScreenId) {
  const ds = useDesignSystemId();
  const decisions = useFeatureDecisions();
  return resolveScreen(screenId, ds, decisions);
}

/** Resolve a feature's UX variant for the current design system decisions. */
export function useFeatureVariant(featureId: string): string | undefined {
  const decisions = useFeatureDecisions();
  return getFeatureVariant(featureId, decisions);
}

function subscribeFontPreset(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(FONT_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(FONT_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useFontPreset(): FontPresetId {
  return useSyncExternalStore(subscribeFontPreset, getFontPreset, () => "default");
}

export function useSetFontPreset() {
  return useCallback((id: FontPresetId) => {
    setFontPreset(id);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(FONT_EVENT));
  }, []);
}

/** Ensure the current design system is applied to the DOM (idempotent). */
export function useApplyDesignSystem() {
  const ds = useDesignSystemId();
  // apply on read; safe in effect-like contexts too
  if (typeof document !== "undefined") {
    applyDesignSystem(ds);
    applyFontPreset(getFontPreset());
  }
  return ds;
}
