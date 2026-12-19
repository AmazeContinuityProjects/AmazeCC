import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

// The network hook is the seam: fixed per-class statistics for both servers.
vi.mock("../components/custom/exams/marks-predictor/useClassStatSources", () => ({
  useClassStatSources: () => ({
    amazecc: { byClass: { C_SMALL: { count: 4, mean: 55, sd: 6 } }, answered: 1, requested: 2, failed: 0 },
    unicc: { byClass: { C_BIG: { count: 30, mean: 70, sd: 8 } }, answered: 1, requested: 2, failed: 0 },
    isLoading: false,
    refresh: () => {},
  }),
}));

import { useCourseStatsSources } from "../components/custom/exams/marks-predictor/useCourseStatsSources";
import type { EnrolledCourseItem } from "../components/custom/exams/marks-predictor/useCoursePredictionScope";

const courses = [
  {
    courseCode: "AA101",
    courseTitle: "Small class",
    courseType: "Theory Only",
    credits: 3,
    theoryCourse: { classNbr: "C_SMALL" },
  },
  {
    courseCode: "BB102",
    courseTitle: "Big class",
    courseType: "Theory Only",
    credits: 3,
    theoryCourse: { classNbr: "C_BIG" },
  },
] as EnrolledCourseItem[];

let latest: ReturnType<typeof useCourseStatsSources>;

function Harness() {
  latest = useCourseStatsSources(courses, {}, "CH20262701");
  return null;
}

// jsdom's localStorage is inert in this environment, so stub a working one
// (same pattern as marksPredictorStorage.test.ts).
const makeLS = () => {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
};

beforeEach(() => {
  vi.stubGlobal("localStorage", makeLS());
  render(<Harness />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useCourseStatsSources", () => {
  it("picks the server with the larger sample by default", () => {
    expect(latest.isSourceAuto(courses[0])).toBe(true);
    expect(latest.sourceForCourse(courses[0])).toBe("amazecc");
    expect(latest.sourceForCourse(courses[1])).toBe("unicc");
  });

  it("remembers a manual choice and applies it over the larger sample", () => {
    act(() => latest.handleSourceChange(courses[1], "amazecc"));
    expect(latest.sourceForCourse(courses[1])).toBe("amazecc");
    expect(latest.isSourceAuto(courses[1])).toBe(false);
    expect(JSON.parse(localStorage.getItem("amazecc_predictor_stats_source")!)).toEqual({
      BB102: "amazecc",
    });
    // The merged statistics follow the choice: AmazeCC has no entry for
    // C_BIG, so the base payload (empty) stays.
    expect(latest.mergedStats.C_BIG).toBeUndefined();
  });

  it("returns every subject to Auto with resetSources", () => {
    act(() => latest.handleSourceChange(courses[0], "unicc"));
    expect(latest.hasManualSource).toBe(true);
    act(() => latest.resetSources());
    expect(latest.hasManualSource).toBe(false);
    expect(latest.sourceForCourse(courses[0])).toBe("amazecc");
    expect(localStorage.getItem("amazecc_predictor_stats_source")).toBe("{}");
  });

  it("merges the resolved source's statistics over the base payload", () => {
    expect(latest.mergedStats.C_SMALL).toEqual({ count: 4, mean: 55, sd: 6 });
    expect(latest.mergedStats.C_BIG).toEqual({ count: 30, mean: 70, sd: 8 });
  });

  it("describes both servers for one subject", () => {
    expect(latest.sourceDetailFor(courses[1])).toEqual({
      amazecc: null,
      unicc: { count: 30, mean: 70, sd: 8 },
    });
  });
});
