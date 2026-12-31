/**
 * Intro song gate (API-driven).
 *
 * The song config (which audio, start offset, which users) is managed from the
 * admin dashboard and stored in AmazeCC-API (app_config: intro_song). The main
 * app resolves the matching song for the current user via the public endpoint
 * and plays it once per (songId, user).
 *
 * Identity: we match by VTOP register number (primary) and application number
 * (fallback). The cached payments payload is the authoritative source for the
 * register number; the profile may only expose an application number.
 */

import { getActiveRegNumber } from "@/lib/social/identity";
import { storage } from "@/lib/storage";
import { getActiveApiUrl, PRIMARY_API_URL } from "@/lib/fetch-utils";

export const INTRO_SONG_FLAG_PREFIX = "intro_song_played_v3";

/** The `storage.cache` name the sync engine writes the VTOP `payments` payload to. */
const PAYMENTS_CACHE = "payments";

const REGISTER_KEYS = ["registerNo", "registerNumber", "regNo", "regNumber"] as const;

export type IntroSongRule = {
  id: string;
  enabled: boolean;
  title?: string;
  src: string;
  startSeconds?: number;
  registerNumbers?: string[];
  applicationNumbers?: string[];
};

export type IntroSongConfig = {
  enabled: boolean;
  songs: IntroSongRule[];
};

export type ResolvedIntroSong = {
  id: string;
  title?: string;
  src: string;
  startSeconds: number;
};

export function getCachedRegisterNumber(): string | null {
  try {
    const cached = storage.cache.get(PAYMENTS_CACHE) as Record<string, unknown> | null;
    const info = cached?.studentInfo ?? cached;
    if (!info || typeof info !== "object") return null;
    for (const key of REGISTER_KEYS) {
      const value = (info as Record<string, unknown>)[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  } catch {
    // cache miss / unparseable
  }
  return null;
}

export function getIntroSongRegisterNumber(): string {
  return getCachedRegisterNumber() || getActiveRegNumber();
}

function normalise(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}

function inList(value: string | null | undefined, list: readonly string[] | undefined): boolean {
  const id = normalise(value);
  if (!id || !Array.isArray(list)) return false;
  return list.map(normalise).includes(id);
}

export function matchesIntroSongRule(
  rule: IntroSongRule,
  registerNo?: string | null,
  applicationNumber?: string | null,
): boolean {
  if (!rule?.enabled) return false;
  const regHit = inList(registerNo, rule.registerNumbers);
  const appHit = inList(applicationNumber, rule.applicationNumbers);
  return regHit || appHit;
}

/** Pure resolver: pick the first matching enabled song for this user. */
export function resolveIntroSong(
  config: IntroSongConfig | null | undefined,
  registerNo?: string | null,
  applicationNumber?: string | null,
): ResolvedIntroSong | null {
  if (!config?.enabled || !Array.isArray(config.songs)) return null;
  const match = config.songs.find((s) => matchesIntroSongRule(s, registerNo, applicationNumber));
  if (!match || !match.src) return null;
  return {
    id: match.id || "song",
    title: match.title || "",
    src: match.src,
    startSeconds: Number.isFinite(Number(match.startSeconds)) ? Number(match.startSeconds) : 0,
  };
}

function safeGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function flagKey(songId: string, registerNo?: string | null, applicationNumber?: string | null): string | null {
  const reg = normalise(registerNo);
  const app = normalise(applicationNumber);
  const user = reg || app;
  if (!user) return null;
  const song = String(songId || "song").trim();
  return `${INTRO_SONG_FLAG_PREFIX}_${song}_${user}`;
}

export function hasPlayedIntroSong(
  songId: string,
  registerNo?: string | null,
  applicationNumber?: string | null,
): boolean {
  const key = flagKey(songId, registerNo, applicationNumber);
  if (!key) return false;
  return safeGet(key) === "1";
}

export function markIntroSongPlayed(
  songId: string,
  registerNo?: string | null,
  applicationNumber?: string | null,
): void {
  const key = flagKey(songId, registerNo, applicationNumber);
  if (!key) return;
  safeSet(key, "1");
}

export function clearIntroSongFlag(
  songId: string,
  registerNo?: string | null,
  applicationNumber?: string | null,
): void {
  const key = flagKey(songId, registerNo, applicationNumber);
  if (typeof window === "undefined" || !key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Fetch the resolved intro song for this user from the API. */
export async function fetchResolvedIntroSong(
  registerNo?: string | null,
  applicationNumber?: string | null,
): Promise<ResolvedIntroSong | null> {
  const reg = String(registerNo ?? "").trim();
  const app = String(applicationNumber ?? "").trim();
  if (!reg && !app) return null;

  const qs = new URLSearchParams();
  if (reg) qs.set("registerNo", reg);
  if (app) qs.set("applicationNumber", app);

  const base = (getActiveApiUrl() || PRIMARY_API_URL).replace(/\/+$/, "");
  const url = `${base}/api/settings/intro-song`;
  // Ask first without the student's number, and send it only if songs are switched on.
  const open = await fetch(url, { method: "GET" });
  if (!open.ok || !(await open.json().catch(() => null))?.enabled) return null;
  const res = await fetch(`${url}?${qs.toString()}`, { method: "GET" });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const song = data?.song;
  if (!data?.success || !data?.enabled || !song?.src) return null;
  return {
    id: String(song.id || "song"),
    title: typeof song.title === "string" ? song.title : "",
    src: String(song.src),
    startSeconds: Number.isFinite(Number(song.startSeconds)) ? Number(song.startSeconds) : 0,
  };
}
