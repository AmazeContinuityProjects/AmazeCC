import { beforeEach, describe, expect, it } from "vitest";
import { storage } from "@/lib/storage";
import { isEmptyOverSaved } from "@/lib/sync-engine/operations";

const saved = (semester: string, n: number) =>
  storage.attendance.set({
    semester,
    attendance: Array.from({ length: n }, (_, i) => ({ courseCode: `C${i}` })),
  } as never);

describe("empty VTOP answer over saved attendance", () => {
  beforeEach(() => localStorage.clear());

  it("refuses an empty list for the semester we already have courses for", () => {
    saved("CH20262705", 6);
    expect(isEmptyOverSaved({ semester: "CH20262705", attendance: [] }, "CH20262705")).toBe(true);
    expect(isEmptyOverSaved({ attendance: [] }, "CH20262705")).toBe(true);
  });

  it("lets a new semester start empty", () => {
    saved("CH20262701", 6);
    expect(isEmptyOverSaved({ semester: "CH20262705", attendance: [] }, "CH20262705")).toBe(false);
  });

  it("lets a first sync be empty, and never blocks real data", () => {
    expect(isEmptyOverSaved({ semester: "CH20262705", attendance: [] }, "CH20262705")).toBe(false);
    saved("CH20262705", 6);
    expect(isEmptyOverSaved({ semester: "CH20262705", attendance: [{ courseCode: "X" }] }, "CH20262705")).toBe(false);
  });
});
