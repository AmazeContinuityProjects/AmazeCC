import type { DesignSystemId, EngineConfigV1 } from "./contracts";

export const ENGINE_CONFIG_STORAGE_KEY = "uiEngine.config.v1";

export function defaultEngineConfig(): EngineConfigV1 {
  return {
    version: 1,
    global: {
      designSystem: "neobrutalism",
      theme: "system",
      fontPreset: "default",
      providers: {},
      components: {},
      variants: {},
      ux: {},
    },
    designSystems: {},
    screens: {},
    components: {},
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

export function migrateLegacyToEngineConfig(raw: unknown): EngineConfigV1 {
  const base = defaultEngineConfig();
  if (!isRecord(raw)) return base;
  // accept already-shaped v1
  if (raw.version === 1 && isRecord(raw.global)) {
    const g = raw.global as Record<string, unknown>;
    const ds = g.designSystem;
    return {
      ...base,
      ...raw,
      version: 1,
      global: {
        ...base.global,
        ...g,
        designSystem:
          ds === "classic" || ds === "neobrutalism" || ds === "minimalist"
            ? (ds as DesignSystemId)
            : base.global.designSystem,
      },
      designSystems: isRecord(raw.designSystems) ? (raw.designSystems as EngineConfigV1["designSystems"]) : {},
      screens: isRecord(raw.screens) ? (raw.screens as EngineConfigV1["screens"]) : {},
      components: isRecord(raw.components) ? (raw.components as EngineConfigV1["components"]) : {},
    } as EngineConfigV1;
  }
  // legacy: {designSystem:"..."}
  const legacyDs = raw.designSystem;
  if (legacyDs === "classic" || legacyDs === "neobrutalism" || legacyDs === "minimalist") {
    base.global.designSystem = legacyDs;
  }
  return base;
}

export function loadEngineConfig(
  storage: Pick<Storage, "getItem"> | null = typeof localStorage !== "undefined" ? localStorage : null,
): EngineConfigV1 {
  if (!storage) return defaultEngineConfig();
  try {
    const raw = storage.getItem(ENGINE_CONFIG_STORAGE_KEY);
    if (raw) return migrateLegacyToEngineConfig(JSON.parse(raw));
    // seed from legacy keys (backward compatible)
    const seeded = defaultEngineConfig();
    const legacyDs = storage.getItem("designSystem");
    if (legacyDs === "classic" || legacyDs === "neobrutalism" || legacyDs === "minimalist")
      seeded.global.designSystem = legacyDs;
    const legacyFont = storage.getItem("designSystem.fontPreset");
    if (legacyFont === "default" || legacyFont === "geist" || legacyFont === "system")
      seeded.global.fontPreset = legacyFont;
    return seeded;
  } catch {
    return defaultEngineConfig();
  }
}

export function saveEngineConfig(
  config: EngineConfigV1,
  storage: Pick<Storage, "setItem"> | null = typeof localStorage !== "undefined" ? localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(ENGINE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}
