import { describe, expect, it } from "vitest";
import { describeChange, diffSnapshots, summarizeChanges, type DataSnapshot } from "@/lib/syncChanges";

const base = (): DataSnapshot => ({
  semester: "CH20262705",
  attendance: {
    "BFRE101L|TH": { course: "French I", attended: 20, total: 24 },
    "BCSE302L|TH": { course: "Web Programming", attended: 14, total: 24 },
  },
  marks: { "BFRE101L|TH|CAT - I": { course: "French I", title: "CAT - I", scored: "36", max: "50" } },
  grades: {},
  cgpa: "9.18",
});

describe("what a sync changed", () => {
  it("finds new marks, revised marks, attendance and CGPA", () => {
    const before = base();
    const after = base();
    after.marks["BFRE101L|TH|CAT - II"] = { course: "French I", title: "CAT - II", scored: "38", max: "50" };
    after.marks["BFRE101L|TH|CAT - I"] = { ...before.marks["BFRE101L|TH|CAT - I"], scored: "40" };
    after.attendance["BCSE302L|TH"] = { course: "Web Programming", attended: 15, total: 26 };
    after.cgpa = "9.21";
    const d = diffSnapshots(before, after);
    expect(d.firstSync).toBe(false);
    expect(summarizeChanges(d)).toBe("1 new mark · 1 mark changed · attendance in 1 course · CGPA 9.21");
    const att = d.items.find((i) => i.kind === "attendance")!;
    expect(describeChange(att)).toEqual({ title: "Web Programming", detail: "1 class present, 1 absent · now 57.7%" });
    const mark = d.items.find((i) => i.kind === "mark")!;
    expect(describeChange(mark).detail).toBe("CAT - II: 38/50");
  });

  it("says nothing changed", () => {
    expect(summarizeChanges(diffSnapshots(base(), base()))).toBe("No changes since last sync");
  });

  it("does not call everything new on a first sync or a semester switch", () => {
    const empty: DataSnapshot = { semester: null, attendance: {}, marks: {}, grades: {}, cgpa: null };
    expect(diffSnapshots(empty, base())).toEqual({ firstSync: true, items: [] });
    expect(diffSnapshots(base(), { ...base(), semester: "CH20262801" }).firstSync).toBe(true);
  });
});
