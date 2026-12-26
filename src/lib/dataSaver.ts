import { readSettings } from "@/store/settingsAtoms";

/** Data saver: the switch in Settings → Sync, or the browser's own data saver. */
export function dataSaverOn(): boolean {
  if (typeof window === "undefined") return false;
  const browser = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return readSettings().lowDataMode === true || browser?.saveData === true;
}
