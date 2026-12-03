import { describe, it, expect, vi, beforeEach } from "vitest";
import { assessmentKeyFor, assessmentStatsKey, remapCohortStats, syncMarksDiff } from "@/lib/marksSync";
import { normalisedPct } from "@/components/custom/exams/courseHelpers";

vi.mock("@/lib/sync-engine", () => ({ api: vi.fn() }));
import { api } from "@/lib/sync-engine";

/**
 * jsdom hands vitest an opaque origin, so `localStorage` is absent. Same in-memory
 * shim as the other suites that need it.
 */
function installLocalStorage() {
  const map = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: stub,
    configurable: true,
    writable: true,
  });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", {
      value: stub,
      configurable: true,
      writable: true,
    });
  }
}

installLocalStorage();

/**
 * The legacy client-side digest contract used by the old API.
 *
 * `assessmentKeyFor` remains byte-identical to the legacy API contract. Hono
 * no longer exposes or requires this digest.
 */
describe("assessmentKeyFor (client)", () => {
  it("matches the legacy server implementation byte-for-byte", async () => {
    await expect(assessmentKeyFor("CH2026270102001", "theory", "Continuous Assessment Test - I")).resolves.toBe(
      "980839950cdf23ab162c753ae63ad4b8",
    );
  });

  it("separates theory from lab", async () => {
    const theory = await assessmentKeyFor("X", "theory", "CAT I");
    const lab = await assessmentKeyFor("X", "lab", "CAT I");
    expect(theory).not.toBe(lab);
  });
});

/**
 * `remapCohortStats` translates the server payload into what the course pages read.
 *
 * Regression test for a real outage: the implementation read `entry.overall`, a key
 * the server never sends (it carries the figure flat as `{ count, mean, sd }`), and
 * `?? null` turned that into permanent, silent "no data" on every marks page while
 * localStorage held perfect statistics.
 */
describe("remapCohortStats", () => {
  const CLASS = "CH2026270102001";
  const serverEntry = {
    count: 25,
    mean: 53.36,
    sd: 14.03,
    assessments: {} as Record<string, unknown>,
  };

  it("reads the flat overall figure, not a nested key", async () => {
    const out = await remapCohortStats({ [CLASS]: serverEntry }, []);
    expect(out[CLASS].overall).toEqual({ count: 25, mean: 53.36, sd: 14.03 });
  });

  it("maps a legacy assessment by its re-derived digest key", async () => {
    const key = await assessmentKeyFor(CLASS, "theory", "Continuous Assessment Test - I");
    const payload = {
      [CLASS]: {
        ...serverEntry,
        assessments: { [key]: { count: 12, mean: 68.5, sd: 9.1 } },
      },
    };
    const courses = [
      {
        theory: {
          classNbr: CLASS,
          assessments: [{ title: "Continuous Assessment Test - I" }],
        },
        lab: null,
      },
    ];
    const out = await remapCohortStats(payload, courses);
    expect(out[CLASS].assessments["Continuous Assessment Test - I"]).toEqual({
      count: 12,
      mean: 68.5,
      sd: 9.1,
    });
  });

  it("joins keyed server metadata and separates same-title theory and lab assessments", async () => {
    const theory = { count: 12, mean: 68.5, sd: 9.1 };
    const lab = { count: 8, mean: 74, sd: 6.2 };
    const payload = {
      [CLASS]: {
        ...serverEntry,
        assessments: {
          opaqueTheoryKey: { ...theory, component: "theory", title: "CAT I" },
          opaqueLabKey: { ...lab, component: "lab", title: "CAT I" },
        },
      },
    };
    const courses = [
      {
        theory: { classNbr: CLASS, assessments: [{ title: "CAT I" }] },
        lab: { classNbr: CLASS, assessments: [{ title: "CAT I" }] },
      },
    ];

    const out = await remapCohortStats(payload, courses);

    expect(out[CLASS].assessments[assessmentStatsKey("theory", "CAT I")]).toEqual({
      ...theory,
      component: "theory",
      title: "CAT I",
    });
    expect(out[CLASS].assessments[assessmentStatsKey("lab", "CAT I")]).toEqual({
      ...lab,
      component: "lab",
      title: "CAT I",
    });
    expect(out[CLASS].assessments["CAT I"]).toBeUndefined();
  });

  it("yields null overall when the entry carries no figure", async () => {
    const out = await remapCohortStats({ [CLASS]: { assessments: {} } }, []);
    expect(out[CLASS].overall).toBeNull();
    expect(out[CLASS].assessments).toEqual({});
  });

  it("treats the server's empty placeholder as no data, not a zero average", async () => {
    const out = await remapCohortStats({ [CLASS]: { count: 0, mean: 0, sd: 0, assessments: {} } }, []);
    expect(out[CLASS].overall).toBeNull();
  });

  it("ignores assessments with no matching statistic", async () => {
    const out = await remapCohortStats({ [CLASS]: serverEntry }, [
      {
        theory: { classNbr: CLASS, assessments: [{ title: "CAT II" }] },
        lab: null,
      },
    ]);
    expect(out[CLASS].overall).toEqual({ count: 25, mean: 53.36, sd: 14.03 });
    expect(out[CLASS].assessments).toEqual({});
  });
});
/**
 * One-time backfill.
 *
 * Per-assessment statistics only arrive when a mark *changes*, so stable marks would
 * otherwise never contribute. The first sync sends everything once; the server
 * reconciles each against any legacy record and mints a token, and later syncs resume
 * diffing. The flag is set only on success so a failed backfill retries.
 */
describe("syncMarksDiff backfill", () => {
  const MARKS = {
    courses: [
      {
        courseCode: "AAA1001",
        courseType: "Theory Only",
        classNbr: "C1",
        slot: "A1",
        credits: 3,
        assessments: [{ title: "CAT I", maxMark: 50, scoredMark: 40, weightagePercent: 15, weightageMark: 12 }],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("never calls the retired /api/marks/sync endpoint", async () => {
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, tokens: [] }),
    });
    // Identical old and new: no diff to send, and no write endpoint any more.
    await syncMarksDiff(MARKS, MARKS);
    const calls = (api as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.some((c) => c[0] === "marks/sync")).toBe(false);
    // The only network work is the read-only token bootstrap.
    expect(calls.some((c) => c[0] === "marks/tokens")).toBe(true);
  });

  it("skips unchanged values once the backfill is done", async () => {
    window.localStorage.setItem("marksSyncBackfillV2", "true");
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, tokens: [], legacy: [] }),
    });
    await syncMarksDiff(MARKS, MARKS);
    // The only call is the token bootstrap (store was empty); no marks are sent.
    expect(api).toHaveBeenCalledOnce();
    expect((api as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe("marks/tokens");
  });

  it("retries the backfill after a failure", async () => {
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false });
    await syncMarksDiff(MARKS, MARKS);
    expect(window.localStorage.getItem("marksSyncBackfillV2")).toBeNull();
  });

  it("still sends genuinely changed marks without the backfill", async () => {
    window.localStorage.setItem("marksSyncBackfillV2", "true");
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });
    const changed = JSON.parse(JSON.stringify(MARKS));
    changed.courses[0].assessments[0].scoredMark = 45;
    await syncMarksDiff(MARKS, changed);
    expect(api).toHaveBeenCalledOnce();
  });
});

describe("syncMarksDiff cohort scores", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, tokens: [] }),
    });
  });

  // The old cohort-math assertion inspected the `contributions` body posted to
  // /api/marks/sync. That endpoint is gone — the API ingests marks at
  // attendance time — so the client no longer computes or posts contributions.
  it("makes no write call even when marks change", async () => {
    const marks = {
      courses: [
        {
          courseCode: "AAA1001",
          courseType: "Theory Only",
          classNbr: "C1",
          slot: "A1",
          credits: 3,
          assessments: [
            { title: "CAT I", maxMark: "50", scoredMark: "0", weightagePercent: "15", weightageMark: "0" },
            { title: "CAT II", maxMark: "50", scoredMark: "-", weightagePercent: "15", weightageMark: "" },
          ],
        },
      ],
    };
    await syncMarksDiff(marks, marks);
    expect((api as ReturnType<typeof vi.fn>).mock.calls.some((c) => c[0] === "marks/sync")).toBe(false);
  });
});

/**
 * Token store and frozen visibility.
 *
 * Writes now happen server-side at attendance time, so there are no receipts to
 * file and no resends to check. The client only bootstraps the token set from
 * the read endpoint and reports which held keys it cannot update.
 */
describe("token receipts and frozen visibility", () => {
  const MARKS2 = {
    courses: [
      {
        courseCode: "AAA1001",
        courseType: "Theory Only",
        classNbr: "C1",
        slot: "A1",
        credits: 3,
        assessments: [{ title: "CAT I", maxMark: 50, scoredMark: 40, weightagePercent: 15, weightageMark: 12 }],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("bootstraps tokens from the read endpoint with no write call", async () => {
    const { getStoredTokens, syncMarksDiff: sync } = await import("@/lib/marksSync");
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        tokens: [{ classId: "C1", scope: "overall", assessmentKey: "overall", token: "tok-overall" }],
      }),
    });

    const result = await sync(MARKS2, MARKS2);

    expect(result.mismatches).toEqual([]);
    expect(getStoredTokens()["C1::overall::overall"]).toBe("tok-overall");
    expect((api as ReturnType<typeof vi.fn>).mock.calls.some((c) => c[0] === "marks/sync")).toBe(false);
  });

  it("never reports a receipt mismatch without a sync write", async () => {
    window.localStorage.setItem("marksTokensV1", JSON.stringify({ "C1::overall::overall": "tok-old" }));
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, tokens: [] }),
    });

    const { syncMarksDiff: sync } = await import("@/lib/marksSync");
    const result = await sync(MARKS2, MARKS2);
    expect(result.mismatches).toEqual([]);
    expect((api as ReturnType<typeof vi.fn>).mock.calls.some((c) => c[0] === "marks/sync")).toBe(false);
  });

  it("lists held keys the sync did not cover as frozen", async () => {
    window.localStorage.setItem(
      "marksTokensV1",
      JSON.stringify({
        "C1::overall::overall": "tok-overall",
        "C9::assessment::k9": "tok-stale",
      }),
    );
    window.localStorage.setItem("marksSyncBackfillV2", "true");
    (api as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ tally: {}, tokens: {} }),
    });

    const { syncMarksDiff: sync, getFrozenKeys } = await import("@/lib/marksSync");
    const result = await sync(MARKS2, MARKS2);
    // C9 was never sent this sync and the store already held it: frozen.
    expect(result.frozen).toContain("C9::assessment::k9");
    // Persisted for the UI badge.
    expect(getFrozenKeys()).toContain("C9::assessment::k9");
  });
});
describe("normalisedPct", () => {
  it("normalises earned points against released weightage", () => {
    // 54 of 60 released = 90%.
    expect(normalisedPct(54, 60)).toBeCloseTo(90, 9);
  });

  it("is 100 when everything released is earned", () => {
    expect(normalisedPct(100, 100)).toBe(100);
  });

  it("is 0 when nothing has been released, not NaN", () => {
    expect(normalisedPct(0, 0)).toBe(0);
  });
});
