import { describe, expect, it } from "vitest";
import { compareTerms, defaultCompareTarget, type SemesterRow } from "@/lib/gradeHistory";
import type { GradeItem } from "@/types/data/allgrades";

const course = (grade: string, total: string): GradeItem => ({
  slNo: "1",
  courseCode: "X",
  courseTitle: "X",
  courseType: "TH",
  grandTotal: total,
  grade,
  courseId: null,
});
const row = (id: string, gpa: number, courses: GradeItem[], avg = 0): SemesterRow => ({
  id,
  label: id,
  gpa,
  courses,
  scored: avg ? courses : [],
  avgScore: avg,
  avgPoints: 0,
});

describe("compareTerms", () => {
  it("reports GPA and score change and each term's grade mix", () => {
    const a = row("B", 8.9, [course("S", "92"), course("A", "84"), course("A", "81")], 85.7);
    const b = row("A", 8.2, [course("A", "80"), course("B", "72")], 76);
    const cmp = compareTerms(a, b);
    expect(cmp.gpaDelta).toBe(0.7);
    expect(cmp.scoreDelta).toBe(9.7);
    expect(cmp.a.mix).toEqual([
      { grade: "S", count: 1 },
      { grade: "A", count: 2 },
    ]);
    expect(cmp.b.courses).toBe(2);
  });

  it("defaults to the previous graded term, else the next", () => {
    const rows = [row("A", 8, [course("A", "")]), row("B", 0, []), row("C", 9, [course("S", "")])];
    expect(defaultCompareTarget(rows, "C")?.id).toBe("A");
    expect(defaultCompareTarget(rows, "A")?.id).toBe("C");
    expect(defaultCompareTarget([rows[0]], "A")).toBeNull();
  });
});
