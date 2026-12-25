"use client";

import { useSyncExternalStore } from "react";
import { onFeatureFlags } from "./posthog";

/**
 * Features hidden until they are ready (team, 2026-12-25: few people open them
 * and the app felt crowded). Hidden means no menu, search or pin leads there.
 * The pages, invite links and saved data stay.
 *
 * To bring one back, turn its flag on in PostHog, for everyone or a share of
 * people; no release is needed. With no flag, no answer yet or PostHog
 * blocked, the feature stays hidden.
 */
export const FEATURE_FLAGS = {
  clubs: "show-club-hub",
  cabshare: "show-cab-share",
  social: "show-social",
} as const;

export type SwitchedFeature = keyof typeof FEATURE_FLAGS;

const NONE: readonly SwitchedFeature[] = [];
export const ALL_FEATURES = Object.keys(FEATURE_FLAGS) as SwitchedFeature[];
let shown: readonly SwitchedFeature[] = NONE;
let listening = false;
const watchers = new Set<() => void>();

function read(enabledFlags: string[]) {
  const next = ALL_FEATURES.filter((f) => enabledFlags.includes(FEATURE_FLAGS[f]));
  if (next.join() === shown.join()) return;
  shown = next;
  watchers.forEach((w) => w());
}

function subscribe(watcher: () => void) {
  watchers.add(watcher);
  if (!listening) {
    listening = true;
    onFeatureFlags(read);
  }
  return () => void watchers.delete(watcher);
}

/** The switched features that are on for this person. */
export function useShownFeatures(): readonly SwitchedFeature[] {
  return useSyncExternalStore(
    subscribe,
    () => shown,
    () => NONE,
  );
}

/** Pin id → the feature it opens. "more" is an old pin that opens Social. */
const PIN_FEATURE: Record<string, SwitchedFeature> = { clubs: "clubs", cabshare: "cabshare", more: "social" };

/** Drop pins (ids or `{ id }`) that lead to a hidden feature. */
export function shownPins<T extends string | { id: string }>(
  pins: readonly T[],
  features: readonly SwitchedFeature[],
): T[] {
  return pins.filter((pin) => {
    const feature = PIN_FEATURE[typeof pin === "string" ? pin : pin.id];
    return !feature || features.includes(feature);
  });
}
