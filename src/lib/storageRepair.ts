/**
 * Safety net for saved data (owner, 2026-12-20).
 *
 * A teammate's app went empty after a sync was cut off halfway, and only
 * wiping site storage brought it back. Two tools:
 *
 * - `repairSavedData()` runs at startup: any synced-data key that no longer
 *   parses, or has the wrong shape, is dropped so the next sync rewrites it
 *   instead of the app reading garbage.
 * - `resetSyncedData()` backs "Reload my data from VTOP" in Settings: it
 *   clears synced data only (sign-in, settings, tasks and FFCS plans stay)
 *   and asks for a full sync on the next start.
 */

/** Keys the sync engine writes, with the shape each must have. */
const SYNCED: Record<string, "object" | "array" | "any"> = {
  attendance: "object",
  marks: "object",
  grades: "any",
  allGrades: "object",
  curriculum: "any",
  schedule: "any",
  hostel: "any",
  calender: "any",
  profile: "object",
  profileImages: "any",
  marksStats: "any",
  transportData: "any",
  moodleData: "any",
  vitolData: "any",
  amz_unified_identity: "object",
  amz_unified_academics: "object",
  amz_unified_marks: "object",
  amz_unified_campus: "object",
  amz_unified_events: "any",
};

const SYNCED_PREFIXES = ["cache_", "amaze_friend_finder_cache_"];

export const RESYNC_ON_BOOT_KEY = "amaze_resync_on_boot";

function shapeOk(value: unknown, shape: "object" | "array" | "any"): boolean {
  if (value === null) return true;
  if (shape === "array") return Array.isArray(value);
  if (shape === "object") return typeof value === "object" && !Array.isArray(value);
  return true;
}

/** Drop synced keys that are unreadable or the wrong shape. Returns what was dropped. */
export function repairSavedData(store: Storage = localStorage): string[] {
  const dropped: string[] = [];
  for (const [key, shape] of Object.entries(SYNCED)) {
    let raw: string | null = null;
    try {
      raw = store.getItem(key);
    } catch {
      continue;
    }
    if (raw === null || raw === "") continue;
    let ok = false;
    try {
      ok = shapeOk(JSON.parse(raw), shape);
    } catch {
      ok = false;
    }
    // attendance must carry its course list when it is an object at all.
    if (ok && key === "attendance") {
      try {
        const v = JSON.parse(raw);
        ok = v === null || v.attendance === undefined || Array.isArray(v.attendance);
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        store.removeItem(key);
        dropped.push(key);
      } catch {}
    }
  }
  return dropped;
}

/** Clear synced data (not sign-in, settings, tasks or plans) and ask for a sync on next start. */
export function resetSyncedData(store: Storage = localStorage): number {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k) continue;
    if (k in SYNCED || SYNCED_PREFIXES.some((p) => k.startsWith(p))) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
  store.setItem(RESYNC_ON_BOOT_KEY, "1");
  return keys.length;
}

/** True once after a reset: the caller should start a full sync. */
export function takeResyncRequest(store: Storage = localStorage): boolean {
  try {
    if (store.getItem(RESYNC_ON_BOOT_KEY) !== "1") return false;
    store.removeItem(RESYNC_ON_BOOT_KEY);
    return true;
  } catch {
    return false;
  }
}
