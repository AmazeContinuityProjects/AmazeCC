import { loadEngineConfig } from "./config";
import type { DesignSystemId, EngineConfigV1 } from "./contracts";

/**
 * Shell-level composition slots so a definition file (`uiEngine.config.v1`) can
 * swap chrome independently of the active design system: e.g., Classic tokens
 * with the UniCC top header, or UniCC midnight-blue tokens with the AmazeCC
 * sidebar + bottom nav bar.
 */
export const SHELL_SLOTS = ["shell.navigation", "shell.stats-strip", "shell.settings", "shell.card-border"] as const;
export type ShellSlot = (typeof SHELL_SLOTS)[number];

export type ShellNavigationVariant = "unicc-header" | "amazecc-sidebar" | "amazecc-bottom-nav" | (string & {});
export type ShellStatsVariant = "unicc-stats" | "amazecc-stats" | "none" | (string & {});
export type ShellSettingsVariant = "unicc-overlay" | "full-page" | (string & {});
export type ShellCardBorderVariant = "subtle" | "strong" | (string & {});

export const DEFAULT_SHELL_COMPOSITION: Record<string, Record<ShellSlot, string>> = {
  classic: {
    "shell.navigation": "amazecc-sidebar",
    "shell.stats-strip": "amazecc-stats",
    "shell.settings": "full-page",
    "shell.card-border": "subtle",
  },
  neobrutalism: {
    "shell.navigation": "amazecc-sidebar",
    "shell.stats-strip": "amazecc-stats",
    "shell.settings": "full-page",
    "shell.card-border": "strong",
  },
  minimalist: {
    "shell.navigation": "unicc-header",
    "shell.stats-strip": "unicc-stats",
    "shell.settings": "unicc-overlay",
    "shell.card-border": "subtle",
  },
};

export interface CustomScreenBlock {
  /** Component block id (e.g. "attendance-ring-cards", "marks-grid", "transport-routes"). */
  componentId: string;
  /** Screen that owns the block being borrowed/composed. */
  sourceScreen: string;
  /** Optional variant override (e.g. "unicc" | "amazecc"). */
  variant?: string;
}

export interface CustomScreenDefinition {
  id: string;
  label: string;
  blocks: CustomScreenBlock[];
}

export interface ComposableEngineConfig extends EngineConfigV1 {
  /** Optional feature/component enable-disable flags at the global level. */
  global: EngineConfigV1["global"] & {
    features?: Record<string, boolean>;
  };
  /** Optional design-system-level feature flags. */
  designSystems?: Record<
    string,
    NonNullable<EngineConfigV1["designSystems"]>[string] & {
      features?: Record<string, boolean>;
    }
  >;
  /** Optional per-screen feature flags. */
  screens?: Record<
    string,
    NonNullable<EngineConfigV1["screens"]>[string] & {
      features?: Record<string, boolean>;
    }
  >;
  /** Optional AI/student-composed screens built from blocks across existing screens. */
  customScreens?: Record<string, CustomScreenDefinition>;
}

/**
 * Resolve a shell slot using the standard UX-engine cascade:
 *   design-system variant override -> global variant override -> built-in default
 */
export function resolveShellSlot(slot: ShellSlot, designSystemId: DesignSystemId, config?: EngineConfigV1): string {
  const effectiveConfig = config ?? loadEngineConfig();
  const dsOverride = effectiveConfig.designSystems?.[designSystemId]?.variants?.[slot];
  if (dsOverride) return dsOverride;

  const globalOverride = effectiveConfig.global?.variants?.[slot];
  if (globalOverride) return globalOverride;

  return DEFAULT_SHELL_COMPOSITION[designSystemId]?.[slot] ?? DEFAULT_SHELL_COMPOSITION.classic[slot];
}

export type ShellNavigationMode = "unicc-header" | "sidebar" | "bottom-nav";
export type ShellStatsMode = "unicc" | "amazecc" | "none";
export type ShellSettingsMode = "overlay" | "full-page";

/** Normalize the open-ended navigation slot values into the three rendered shells. */
export function resolveShellNavigationMode(slot: string, fallbackShellId?: string): ShellNavigationMode {
  if (slot === "unicc-header") return "unicc-header";
  if (slot === "amazecc-bottom-nav") return "bottom-nav";
  if (slot === "amazecc-sidebar") return "sidebar";
  return fallbackShellId === "unicc" ? "unicc-header" : "sidebar";
}

/** Normalize the stats-strip slot. AmazeCC stats live in Home, so only UniCC renders the global strip. */
export function resolveShellStatsMode(slot: string): ShellStatsMode {
  if (slot === "none") return "none";
  if (slot === "unicc-stats") return "unicc";
  return "amazecc";
}

/** Normalize the settings slot into the UniCC overlay or the full Profile settings page. */
export function resolveShellSettingsMode(slot: string): ShellSettingsMode {
  return slot === "unicc-overlay" ? "overlay" : "full-page";
}

/**
 * Check whether an individual component/block inside a screen is enabled.
 * Cascade: screen flag -> design-system flag -> global flag -> defaultEnabled (true).
 */
export function isScreenComponentEnabled(
  screenId: string,
  componentId: string,
  designSystemId: DesignSystemId,
  config?: ComposableEngineConfig,
  defaultEnabled = true,
): boolean {
  const effectiveConfig = (config ?? loadEngineConfig()) as ComposableEngineConfig;
  const screenFlag = effectiveConfig.screens?.[screenId]?.features?.[componentId];
  if (typeof screenFlag === "boolean") return screenFlag;

  const dsFlag = effectiveConfig.designSystems?.[designSystemId]?.features?.[componentId];
  if (typeof dsFlag === "boolean") return dsFlag;

  const globalFlag = effectiveConfig.global?.features?.[componentId];
  if (typeof globalFlag === "boolean") return globalFlag;

  return defaultEnabled;
}

/**
 * Read all valid custom screens declared in a definition file so users/AI can
 * assemble brand-new screens by mixing blocks from existing screens.
 */
export function getCustomScreens(config?: ComposableEngineConfig): CustomScreenDefinition[] {
  const effectiveConfig = (config ?? loadEngineConfig()) as ComposableEngineConfig;
  const map = effectiveConfig.customScreens;
  if (!map || typeof map !== "object") return [];
  return Object.values(map).filter((s): s is CustomScreenDefinition =>
    Boolean(s && typeof s.id === "string" && typeof s.label === "string" && Array.isArray(s.blocks)),
  );
}

/** Resolve a single custom composed screen by id. */
export function getCustomScreen(screenId: string, config?: ComposableEngineConfig): CustomScreenDefinition | undefined {
  return getCustomScreens(config).find((s) => s.id === screenId);
}
