import { describe, expect, it } from "vitest";
import {
  PREDICTOR_PUBLIC_SEMESTER,
  chunkCacheKey,
  chunkClassIds,
  courseLadder,
  courseTypeLabel,
  groupCatalogByCourse,
  ladderBands,
  nextGrade,
  pickSourceBySample,
  poolClassStats,
  predictorSemesterForVtopId,
  summarizeSemester,
} from "../lib/predictorSemester";
import type { ParsedCourse } from "../lib/ffcsTypes";

const row = (overrides: Partial<ParsedCourse>): ParsedCourse => ({
  CODE: "BCSE101L",
  TITLE: "Data Structures",
  TYPE: "Theory Only",
  CREDITS: "3",
  ROOM: "AB1-101",
  SLOT: "A1",
  FACULTY: "Prof. One",
  ...overrides,
});

describe("PREDICTOR_PUBLIC_SEMESTER", () => {
  it("is pinned to Fall 2026-27 (CH20262701)", () => {
    expect(PREDICTOR_PUBLIC_SEMESTER.vtopId).toBe("CH20262701");
    expect(PREDICTOR_PUBLIC_SEMESTER.ffcsId).toBe("fall-2026-2027");
    expect(PREDICTOR_PUBLIC_SEMESTER.friendlyName).toBe("Fall Semester Prediction");
  });

  it("resolves a known VTOP id and falls back to the public semester", () => {
    expect(predictorSemesterForVtopId("ch20262705").ffcsId).toBe("winter-2026-2027");
    expect(predictorSemesterForVtopId("nonsense")).toBe(PREDICTOR_PUBLIC_SEMESTER);
    expect(predictorSemesterForVtopId(null)).toBe(PREDICTOR_PUBLIC_SEMESTER);
  });
});

describe("groupCatalogByCourse", () => {
  it("groups sections under one course code and keeps the first real metadata", () => {
    const groups = groupCatalogByCourse([
      row({ CLASS_ID: "CH2026270100002", SLOT: "B1", TITLE: "" }),
      row({ CLASS_ID: "CH2026270100001", SLOT: "A1", FACULTY: "Prof. Two", EMPLOYEE_SCHOOL: "SCOPE" }),
      row({ CODE: "BMAT101L", TITLE: "Calculus", CLASS_ID: "CH2026270100003", EMPLOYEE_SCHOOL: "SAS" }),
    ]);

    expect(groups.map((g) => g.code)).toEqual(["BCSE101L", "BMAT101L"]);
    const ds = groups[0];
    expect(ds.title).toBe("Data Structures");
    expect(ds.credits).toBe(3);
    expect(ds.sections.map((s) => s.classId)).toEqual(["CH2026270100001", "CH2026270100002"]);
    expect(ds.sections.map((s) => s.slot)).toEqual(["A1", "B1"]);
    expect(ds.schools).toEqual(["SCOPE"]);
  });

  it("dedupes a class id listed twice and drops blank codes", () => {
    const groups = groupCatalogByCourse([
      row({ CLASS_ID: "CH2026270100001" }),
      row({ CLASS_ID: "CH2026270100001" }),
      row({ CODE: "  ", CLASS_ID: "CH2026270100009" }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].sections).toHaveLength(1);
  });
});

describe("chunkClassIds", () => {
  it("dedupes, sorts and cuts into stable request-sized chunks", () => {
    const ids = Array.from({ length: 205 }, (_, i) => `CH202627010${String(i).padStart(4, "0")}`);
    const chunks = chunkClassIds([...ids, ids[0], " "]);
    expect(chunks.map((c) => c.length)).toEqual([100, 100, 5]);
    expect(chunks.flat()).toHaveLength(205);
    expect(chunks[0][0] < chunks[0][1]).toBe(true);
    // Same input in another order yields the same chunks (stable cache keys).
    expect(chunkClassIds([...ids].reverse())).toEqual(chunks);
  });
});

describe("poolClassStats", () => {
  it("pools means and variances by count, not by averaging", () => {
    const pooled = poolClassStats([
      { count: 2, mean: 70, sd: 10 },
      { count: 8, mean: 80, sd: 5 },
    ])!;
    // mean = (2*70 + 8*80) / 10
    expect(pooled.mean).toBeCloseTo(78, 10);
    // E[X²] = (2*(10²+70²) + 8*(5²+80²)) / 10; var = E[X²] − mean²
    const second = (2 * (100 + 4900) + 8 * (25 + 6400)) / 10;
    expect(pooled.sd).toBeCloseTo(Math.sqrt(second - 78 * 78), 10);
    expect(pooled.count).toBe(10);
  });

  it("ignores unsynced and non-finite classes", () => {
    expect(poolClassStats([{ count: 0, mean: 0, sd: 0 }])).toBeNull();
    expect(poolClassStats([])).toBeNull();
    expect(poolClassStats(undefined)).toBeNull();
    const pooled = poolClassStats([
      { count: 0, mean: 0, sd: 0 },
      { count: 5, mean: 60, sd: 0 },
      { count: 5, mean: Number.NaN, sd: 1 },
    ])!;
    expect(pooled).toEqual({ count: 5, mean: 60, sd: 0 });
  });
});

describe("pickSourceBySample", () => {
  const stats = (count: number) => ({ count, mean: 60, sd: 8 });

  it("picks whichever server has the larger sample", () => {
    expect(pickSourceBySample(stats(8), stats(31))).toBe("unicc");
    expect(pickSourceBySample(stats(31), stats(8))).toBe("amazecc");
  });

  it("keeps AmazeCC on a tie or when one side has no data", () => {
    expect(pickSourceBySample(stats(12), stats(12))).toBe("amazecc");
    expect(pickSourceBySample(stats(5), null)).toBe("amazecc");
    expect(pickSourceBySample(null, stats(5))).toBe("unicc");
    expect(pickSourceBySample(null, null)).toBe("amazecc");
    expect(pickSourceBySample(stats(5), stats(0))).toBe("amazecc");
  });
});

describe("courseLadder", () => {
  it("expands the report's short type codes to the semantic type", () => {
    expect(courseTypeLabel("TH")).toBe("Theory Only");
    expect(courseTypeLabel("eth")).toBe("Embedded Theory");
    expect(courseTypeLabel("WAT")).toBe("WAT");
    // TH is a theory course: with a usable sample it curves, like "Theory Only".
    expect(courseLadder({ count: 40, mean: 65, sd: 9 }, "TH")).toEqual(
      courseLadder({ count: 40, mean: 65, sd: 9 }, "Theory Only"),
    );
    // LO is lab-only: the absolute ladder even with the same sample.
    expect(courseLadder({ count: 40, mean: 65, sd: 9 }, "LO").map((b) => b.limit)).toEqual([90, 80, 70, 60, 55, 50, 0]);
  });

  it("curves a theory course once the sample is usable", () => {
    const curved = courseLadder({ count: 40, mean: 65, sd: 9 }, "Theory Only");
    expect(curved[0].grade).toBe("S");
    // S rides the σ line but never sits below 80.
    expect(curved[0].limit).toBe(Math.max(80, Math.round(65 + 1.5 * expectEffectiveSd(9, 40))));
  });

  it("falls back to the absolute ladder below the sample floor or for lab-only", () => {
    const absolute = [90, 80, 70, 60, 55, 50, 0];
    expect(courseLadder({ count: 4, mean: 65, sd: 9 }, "Theory Only").map((b) => b.limit)).toEqual(absolute);
    expect(courseLadder({ count: 40, mean: 65, sd: 9 }, "Lab Only").map((b) => b.limit)).toEqual(absolute);
    expect(courseLadder(null, "Theory Only").map((b) => b.limit)).toEqual(absolute);
  });
});

// Mirrors effectiveSd (sample σ pooled with the PRIOR_SD=12, PRIOR_DF=4 prior).
function expectEffectiveSd(sd: number, count: number): number {
  const df = Math.max(0, count - 1);
  return Math.sqrt((df * sd * sd + 4 * 144) / (df + 4));
}

describe("ladderBands", () => {
  it("expands boundaries into proportional bands with readable ranges", () => {
    const bands = ladderBands(courseLadder(null, "Theory Only"));
    expect(bands.map((b) => b.grade)).toEqual(["S", "A", "B", "C", "D", "E", "F"]);
    expect(bands[0]).toMatchObject({ limit: 90, width: 10, range: "≥ 90" });
    expect(bands[1]).toMatchObject({ limit: 80, width: 10, range: "≥ 80" });
    expect(bands[6]).toMatchObject({ limit: 0, width: 50, range: "< 50" });
    expect(bands.reduce((sum, b) => sum + b.width, 0)).toBe(100);
  });
});

describe("nextGrade", () => {
  const boundaries = courseLadder(null, "Theory Only");

  it("names the next band above the mark and the climb to it", () => {
    expect(nextGrade(84, boundaries)).toEqual({ grade: "S", climb: 6 });
    // 90 is already inside S; there is no band above it.
    expect(nextGrade(90, boundaries)).toBeNull();
    expect(nextGrade(88, boundaries)).toEqual({ grade: "S", climb: 2 });
    expect(nextGrade(45, boundaries)).toEqual({ grade: "E", climb: 5 });
  });

  it("is null in the top band and clamps junk input", () => {
    expect(nextGrade(95, boundaries)).toBeNull();
    expect(nextGrade(Number.NaN, boundaries)).toEqual({ grade: "E", climb: 50 });
  });
});

describe("chunkCacheKey", () => {
  it("is stable for the same semester + chunk and distinct across chunks", () => {
    const a = ["CH2026270100001", "CH2026270100002"];
    const b = ["CH2026270100003"];
    expect(chunkCacheKey("CH20262701", a)).toBe(chunkCacheKey("CH20262701", a));
    expect(chunkCacheKey("CH20262701", a)).not.toBe(chunkCacheKey("CH20262701", b));
    expect(chunkCacheKey("CH20262701", a)).not.toBe(chunkCacheKey("CH20262705", a));
  });
});

describe("summarizeSemester", () => {
  it("counts courses, sections, synced sections and the median class mean", () => {
    const courses = groupCatalogByCourse([
      row({ CLASS_ID: "C1" }),
      row({ CLASS_ID: "C2" }),
      row({ CODE: "BMAT101L", CLASS_ID: "C3" }),
    ]);
    const snapshot = summarizeSemester(courses, {
      C1: { count: 10, mean: 60, sd: 5 },
      C2: { count: 0, mean: 0, sd: 0 },
      C3: { count: 6, mean: 80, sd: 5 },
    });
    expect(snapshot).toEqual({
      courseCount: 2,
      sectionCount: 3,
      sectionsWithData: 2,
      medianClassMean: 70,
    });
  });

  it("reports a null median when nothing has synced", () => {
    const courses = groupCatalogByCourse([row({ CLASS_ID: "C1" })]);
    expect(summarizeSemester(courses, {}).medianClassMean).toBeNull();
  });
});
