import { beforeEach, describe, expect, it, vi } from "vitest";
import { gradesOwner, knownGrades, restoreUnchanged, type SavedGrades } from "@/lib/gradesSync";
import { ensureDefaultOpsRegistered } from "@/lib/sync-engine/operations";
import { getOp } from "@/lib/sync-engine/operation-registry";
import { storage } from "@/lib/storage";

const details = [{ component: "CAT 1", scoredMark: "45" }];
const course = (courseId: string, grade: string, grandTotal: string, extra = {}) => ({
  courseId,
  courseCode: `CODE-${courseId}`,
  courseType: "ETH",
  grade,
  grandTotal,
  ...extra,
});
const saved: SavedGrades = {
  owner: "STUDENT1",
  grades: {
    S1: {
      grades: [course("C1", "S", "91", { details, range: { S: "90" } }), course("C2", "A", "80", { details: null })],
    },
    S2: null,
  },
};

describe("knownGrades", () => {
  it("lists only courses with saved details", () => {
    expect(knownGrades(saved, "STUDENT1")).toEqual({ S1: { C1: "S|91" } });
  });

  it("offers nothing to another student, or when the owner is unknown", () => {
    expect(knownGrades(saved, "STUDENT2")).toEqual({});
    expect(knownGrades({ grades: saved.grades }, "STUDENT1")).toEqual({});
    expect(knownGrades({ grades: saved.grades }, "")).toEqual({});
    expect(knownGrades(null, "STUDENT1")).toEqual({});
  });
});

describe("restoreUnchanged", () => {
  const response = {
    success: true,
    semesters: {
      S1: {
        gpa: "9.1",
        grades: [
          course("C1", "S", "91", { unchanged: true, creditsEarned: "4" }),
          course("C2", "S", "92", { details }),
        ],
      },
      S2: null,
    },
  };

  it("puts saved details back and keeps everything else from the server", () => {
    const { semesters } = restoreUnchanged(response, saved, "STUDENT1");
    expect(semesters.S1.grades[0]).toEqual(
      course("C1", "S", "91", { details, range: { S: "90" }, creditsEarned: "4" }),
    );
    expect(semesters.S1.grades[1]).toBe(response.semesters.S1.grades[1]);
    expect(semesters.S1.gpa).toBe("9.1");
    expect(semesters.S2).toBeNull();
  });

  it("never fills in another student's details", () => {
    const [first] = restoreUnchanged(response, saved, "STUDENT2").semesters.S1.grades;
    expect((first as { details?: unknown }).details).toBeNull();
  });

  it("passes other shapes through", () => {
    for (const other of [null, { history: {} }, { semesters: null }])
      expect(restoreUnchanged(other, saved, "STUDENT1")).toBe(other);
  });
});

describe("the grades op", () => {
  beforeEach(() => {
    localStorage.clear();
    ensureDefaultOpsRegistered();
  });

  it("asks for everything first, then only for what changed", async () => {
    const full = { success: true, semesters: { S1: { gpa: "9", grades: [course("C1", "S", "91", { details })] } } };
    const same = {
      success: true,
      semesters: { S1: { gpa: "9", grades: [course("C1", "S", "91", { unchanged: true })] } },
    };
    const request = vi.fn().mockResolvedValueOnce(full).mockResolvedValue(same);
    const run = (VtopUsername: string) =>
      getOp("grades")!.run(
        { request, ids: { VtopUsername, VtopPassword: "x" }, emit: vi.fn(), bridge: { setAtom: vi.fn() } } as never,
        { semesterId: "S1" },
      );

    await run("student1");
    expect(request.mock.calls[0][1]).toEqual({ semesterId: "S1" });

    await run("student1");
    expect(request.mock.calls[1][1]).toEqual({ semesterId: "S1", known: { S1: { C1: "S|91" } } });
    expect((storage.allGrades.get() as SavedGrades).grades!.S1!.grades![0].details).toEqual(details);

    await run("student2");
    expect(request.mock.calls[2][1]).toEqual({ semesterId: "S1" });
  });

  it("normalises the owner", () => {
    expect(gradesOwner(" student1 ")).toBe("STUDENT1");
    expect(gradesOwner(undefined)).toBe("");
  });
});
