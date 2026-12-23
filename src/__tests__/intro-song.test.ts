import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  INTRO_SONG_FLAG_PREFIX,
  clearIntroSongFlag,
  getCachedRegisterNumber,
  getIntroSongRegisterNumber,
  hasPlayedIntroSong,
  markIntroSongPlayed,
  matchesIntroSongRule,
  resolveIntroSong,
  type IntroSongConfig,
} from "../lib/introSong/gate";

/** jsdom hands vitest an opaque origin, so `window.localStorage` is absent. */
function installLocalStorage() {
  const w = window as unknown as { localStorage?: Storage };
  if (w.localStorage) return;
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
  Object.defineProperty(w, "localStorage", { value: storage, configurable: true });
}

beforeAll(installLocalStorage);
beforeEach(() => window.localStorage.clear());

const baseConfig: IntroSongConfig = {
  enabled: true,
  songs: [
    {
      id: "song-a",
      enabled: true,
      title: "Song A",
      src: "https://example.com/a.webm",
      startSeconds: 22,
      registerNumbers: ["25BLC1081", "25MID1139"],
      applicationNumbers: ["20626703", "2025001264"],
    },
    {
      id: "song-b",
      enabled: true,
      title: "Song B",
      src: "https://example.com/b.webm",
      startSeconds: 0,
      registerNumbers: ["22BCE0001"],
      applicationNumbers: [],
    },
  ],
};

describe("resolveIntroSong", () => {
  it("matches by register number", () => {
    expect(resolveIntroSong(baseConfig, "25BLC1081", null)?.id).toBe("song-a");
    expect(resolveIntroSong(baseConfig, "25MID1139", null)?.id).toBe("song-a");
  });

  it("matches by application number", () => {
    expect(resolveIntroSong(baseConfig, null, "20626703")?.id).toBe("song-a");
    expect(resolveIntroSong(baseConfig, null, "2025001264")?.id).toBe("song-a");
  });

  it("normalises case and whitespace", () => {
    expect(resolveIntroSong(baseConfig, "  25blc1081 ", null)?.id).toBe("song-a");
    expect(resolveIntroSong(baseConfig, null, " 20626703 ")?.id).toBe("song-a");
  });

  it("returns null for non-matching users", () => {
    expect(resolveIntroSong(baseConfig, "21BCE1234", null)).toBeNull();
    expect(resolveIntroSong(baseConfig, null, "99999999")).toBeNull();
    expect(resolveIntroSong(baseConfig, "", "")).toBeNull();
  });

  it("respects enabled flags", () => {
    expect(resolveIntroSong({ ...baseConfig, enabled: false }, "25BLC1081", null)).toBeNull();
    const disabledSong = { ...baseConfig, songs: [{ ...baseConfig.songs[0], enabled: false }] };
    expect(resolveIntroSong(disabledSong, "25BLC1081", null)).toBeNull();
  });

  it("picks the first matching song for a user", () => {
    const cfg: IntroSongConfig = {
      enabled: true,
      songs: [
        { id: "first", enabled: true, src: "https://example.com/1.webm", registerNumbers: ["25BLC1081"] },
        { id: "second", enabled: true, src: "https://example.com/2.webm", registerNumbers: ["25BLC1081"] },
      ],
    };
    expect(resolveIntroSong(cfg, "25BLC1081", null)?.id).toBe("first");
  });
});

describe("matchesIntroSongRule", () => {
  it("does not treat application number as register number list", () => {
    const rule = { id: "x", enabled: true, src: "s", registerNumbers: ["25BLC1081"], applicationNumbers: ["20626703"] };
    expect(matchesIntroSongRule(rule, "20626703", null)).toBe(false);
    expect(matchesIntroSongRule(rule, null, "25BLC1081")).toBe(false);
    expect(matchesIntroSongRule(rule, "25BLC1081", null)).toBe(true);
    expect(matchesIntroSongRule(rule, null, "20626703")).toBe(true);
  });
});

describe("reading registerNo from the payments cache", () => {
  const cachePayments = (value: unknown) => window.localStorage.setItem("cache_payments", JSON.stringify(value));

  it("reads the registerNo the VTOP payments payload carries", () => {
    cachePayments({ studentInfo: { registerNo: "25BLC1081", studentName: "Someone" } });
    expect(getCachedRegisterNumber()).toBe("25BLC1081");
  });

  it("reads it off the bare object too", () => {
    cachePayments({ registerNo: "25BLC1081" });
    expect(getCachedRegisterNumber()).toBe("25BLC1081");
  });

  it("tolerates other spellings", () => {
    cachePayments({ studentInfo: { registerNumber: "25BLC1081" } });
    expect(getCachedRegisterNumber()).toBe("25BLC1081");
  });

  it("trims and ignores blank", () => {
    cachePayments({ studentInfo: { registerNo: "  25BLC1081  " } });
    expect(getCachedRegisterNumber()).toBe("25BLC1081");
    cachePayments({ studentInfo: { registerNo: "   " } });
    expect(getCachedRegisterNumber()).toBeNull();
  });

  it("returns null for missing/empty/corrupt cache", () => {
    expect(getCachedRegisterNumber()).toBeNull();
    cachePayments({});
    expect(getCachedRegisterNumber()).toBeNull();
    window.localStorage.setItem("cache_payments", "{not json");
    expect(getCachedRegisterNumber()).toBeNull();
  });

  it("prefers cached registerNo over profile application number", () => {
    window.localStorage.setItem("profile", JSON.stringify({ applicationNumber: "20626022" }));
    cachePayments({ studentInfo: { registerNo: "25BLC1081" } });
    expect(getIntroSongRegisterNumber()).toBe("25BLC1081");
  });

  it("falls back to profile when payments missing", () => {
    window.localStorage.setItem("profile", JSON.stringify({ registerNo: "25BLC1081" }));
    expect(getIntroSongRegisterNumber()).toBe("25BLC1081");
  });
});

describe("play-once flag (per song + user)", () => {
  it("starts unset", () => {
    expect(hasPlayedIntroSong("song-a", "25BLC1081")).toBe(false);
  });

  it("is set after mark and read back", () => {
    markIntroSongPlayed("song-a", "25BLC1081");
    expect(hasPlayedIntroSong("song-a", "25BLC1081")).toBe(true);
  });

  it("is per-student", () => {
    markIntroSongPlayed("song-a", "25BLC1081");
    expect(hasPlayedIntroSong("song-a", "25MID1139")).toBe(false);
  });

  it("is per-song", () => {
    markIntroSongPlayed("song-a", "25BLC1081");
    expect(hasPlayedIntroSong("song-b", "25BLC1081")).toBe(false);
  });

  it("prefers register number over application number key", () => {
    markIntroSongPlayed("song-a", "25BLC1081", "20626703");
    expect(hasPlayedIntroSong("song-a", "25BLC1081", "different-app")).toBe(true);
  });

  it("writes a namespaced key", () => {
    markIntroSongPlayed("song-a", "25BLC1081");
    expect(window.localStorage.getItem(`${INTRO_SONG_FLAG_PREFIX}_song-a_25BLC1081`)).toBe("1");
  });

  it("no-ops without identity", () => {
    markIntroSongPlayed("song-a", null, null);
    expect(hasPlayedIntroSong("song-a", null, null)).toBe(false);
  });

  it("clears", () => {
    markIntroSongPlayed("song-a", "25BLC1081");
    clearIntroSongFlag("song-a", "25BLC1081");
    expect(hasPlayedIntroSong("song-a", "25BLC1081")).toBe(false);
  });
});
