import { beforeEach, describe, expect, it } from "vitest";
import { installLocalStorage } from "./helpers/localStorage";
import { repairSavedData, resetSyncedData, takeResyncRequest } from "../lib/storageRepair";

const ls = installLocalStorage();

describe("saved data safety net", () => {
  beforeEach(() => ls.clear());

  it("drops half-written or wrong-shaped synced data and keeps the rest", () => {
    localStorage.setItem("attendance", '{"attendance":[{"courseCode"'); // cut off mid-write
    localStorage.setItem("marks", "[]"); // wrong shape
    localStorage.setItem("allGrades", '{"cgpa":{"cgpa":"8.1"}}'); // fine
    localStorage.setItem("tasks", "not json"); // not synced data: untouched
    expect(repairSavedData().sort()).toEqual(["attendance", "marks"]);
    expect(localStorage.getItem("allGrades")).not.toBeNull();
    expect(localStorage.getItem("tasks")).toBe("not json");
  });

  it("drops attendance whose course list is not a list", () => {
    localStorage.setItem("attendance", '{"attendance":"oops"}');
    expect(repairSavedData()).toEqual(["attendance"]);
  });

  it("reload clears synced data only, then asks for one sync", () => {
    localStorage.setItem("attendance", '{"attendance":[]}');
    localStorage.setItem("cache_marks", "{}");
    localStorage.setItem("IDs", '{"VtopUsername":"x"}');
    localStorage.setItem("tasks", "[]");
    localStorage.setItem("ffcs_timetables", "[]");
    resetSyncedData();
    expect(localStorage.getItem("attendance")).toBeNull();
    expect(localStorage.getItem("cache_marks")).toBeNull();
    expect(localStorage.getItem("IDs")).not.toBeNull();
    expect(localStorage.getItem("tasks")).toBe("[]");
    expect(localStorage.getItem("ffcs_timetables")).toBe("[]");
    expect(takeResyncRequest()).toBe(true);
    expect(takeResyncRequest()).toBe(false);
  });
});
