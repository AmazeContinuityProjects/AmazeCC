import { loadEngineConfig } from "./config";
import type { DesignSystemId, EngineConfigV1 } from "./contracts";

/**
 * Screen-level view contracts that allow AI-generated or student-authored
 * `uiEngine.config.v1` definition files to swap whole screen implementations
 * independently of the outer shell / design system.
 */
export const SCREEN_VIEW_SLOTS = [
  "view.attendance-classes",
  "view.marks",
  "view.exam-schedule",
  "view.grades",
  "view.settings-overlay",
  "view.transport",
] as const;

export type ScreenViewSlot = (typeof SCREEN_VIEW_SLOTS)[number];

/** Built-in view variant ids; custom/AI definitions may register additional strings. */
export type ScreenViewVariant = "amazecc" | "unicc" | (string & {});

export interface ScreenViewMetadata {
  slot: ScreenViewSlot;
  screenId: string;
  label: string;
  description: string;
  supportedVariants: readonly ScreenViewVariant[];
}

export const SCREEN_VIEW_REGISTRY: readonly ScreenViewMetadata[] = [
  {
    slot: "view.attendance-classes",
    screenId: "attendance",
    label: "Attendance Classes View",
    description: "Controls whether Attendance defaults to UniCC circular-ring day cards or the calendar view.",
    supportedVariants: ["amazecc", "unicc"],
  },
  {
    slot: "view.marks",
    screenId: "exams",
    label: "Marks View",
    description: "Controls the course marks implementation on the Exams screen.",
    supportedVariants: ["amazecc", "unicc"],
  },
  {
    slot: "view.exam-schedule",
    screenId: "exams",
    label: "Exam Schedule View",
    description: "Controls the exam schedule layout on the Exams screen.",
    supportedVariants: ["amazecc", "unicc"],
  },
  {
    slot: "view.grades",
    screenId: "exams",
    label: "Grades View",
    description: "Controls the semester grades view on the Exams screen.",
    supportedVariants: ["amazecc", "unicc"],
  },
  {
    slot: "view.settings-overlay",
    screenId: "profile",
    label: "Settings Overlay",
    description: "Controls whether the Settings button opens the simplified UniCC overlay or full settings page.",
    supportedVariants: ["amazecc", "unicc"],
  },
  {
    slot: "view.transport",
    screenId: "transport",
    label: "Transport View",
    description: "Controls the bus routes and transport layout.",
    supportedVariants: ["amazecc", "unicc"],
  },
];

const DEFAULT_UNICC_VIEWS: Record<ScreenViewSlot, ScreenViewVariant> = {
  "view.attendance-classes": "unicc",
  "view.marks": "unicc",
  "view.exam-schedule": "unicc",
  "view.grades": "unicc",
  "view.settings-overlay": "unicc",
  "view.transport": "unicc",
};

const DEFAULT_AMAZECC_VIEWS: Record<ScreenViewSlot, ScreenViewVariant> = {
  "view.attendance-classes": "amazecc",
  "view.marks": "amazecc",
  "view.exam-schedule": "amazecc",
  "view.grades": "amazecc",
  "view.settings-overlay": "amazecc",
  "view.transport": "amazecc",
};

export const DEFAULT_SCREEN_VIEW_VARIANTS: Record<string, Record<ScreenViewSlot, ScreenViewVariant>> = {
  classic: DEFAULT_AMAZECC_VIEWS,
  neobrutalism: DEFAULT_AMAZECC_VIEWS,
  minimalist: DEFAULT_UNICC_VIEWS,
};

function asVariantMap(config: EngineConfigV1 | undefined, path: "global" | "ds" | "screen", key?: string) {
  if (!config) return undefined;
  if (path === "global") return config.global?.variants;
  if (path === "ds" && key) return config.designSystems?.[key]?.variants;
  if (path === "screen" && key) return config.screens?.[key]?.variants;
  return undefined;
}

/**
 * Resolve the active view variant for a screen slot using the standard
 * UX-engine cascade:
 *   screen override → design-system override → global override → built-in default
 */
export function resolveScreenViewVariant(
  screenId: string,
  slot: ScreenViewSlot,
  designSystemId: DesignSystemId,
  config?: EngineConfigV1,
): ScreenViewVariant {
  const effectiveConfig = config ?? loadEngineConfig();
  const screenOverride = asVariantMap(effectiveConfig, "screen", screenId)?.[slot];
  if (screenOverride) return screenOverride;

  const dsOverride = asVariantMap(effectiveConfig, "ds", designSystemId)?.[slot];
  if (dsOverride) return dsOverride;

  const globalOverride = asVariantMap(effectiveConfig, "global")?.[slot];
  if (globalOverride) return globalOverride;

  return DEFAULT_SCREEN_VIEW_VARIANTS[designSystemId]?.[slot] ?? "amazecc";
}
