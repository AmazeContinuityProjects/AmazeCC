import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import "../lib/sync-engine/operations";
import { syncEngine } from "../lib/sync-engine/index";
import { runPageSync } from "../lib/sync-engine/single-sync";
import {
  getSyncSessionSnapshot,
  isSyncSessionOpen,
  openSyncSession,
  closeSyncSession,
  dismissSyncSession,
} from "../lib/sync-engine/sync-session";
import { getOp } from "../lib/sync-engine/operation-registry";
import * as vtopHealth from "../lib/vtopHealth";

function resetToClosedBaseline() {
  closeSyncSession(0);
  vi.runAllTimers();
  openSyncSession("baseline");
  dismissSyncSession();
  openSyncSession("baseline");
  closeSyncSession(0);
  vi.runAllTimers();
}

beforeEach(() => {
  vi.useFakeTimers();
  resetToClosedBaseline();
  (syncEngine as any).ids = { VtopUsername: "u", VtopPassword: "p" };
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
  (syncEngine as any).ids = null;
});

describe("runPageSync lifecycle", () => {
  it("opens with the screen title, runs only its op, hits 100 and closes", async () => {
    const order: string[] = [];
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      order.push(name);
      return { ok: name };
    });
    const applied: unknown[] = [];
    const promise = runPageSync({
      title: "Grades",
      steps: [{ op: "grades", args: { semesterId: "S1" }, apply: (r) => void applied.push(r) }],
      doneLine: "Grades reloaded successfully",
    });
    // Session opens synchronously with the screen title.
    expect(getSyncSessionSnapshot().title).toBe("Grades");
    const result = await promise;
    expect(order).toEqual(["grades"]);
    expect(applied).toEqual([{ ok: "grades" }]);
    expect(result).toEqual({ ok: "grades" });
    expect(getSyncSessionSnapshot().progress).toBe(100);
    expect(getSyncSessionSnapshot().outcome).toBe("success");
    expect(getSyncSessionSnapshot().lines.some((l) => l.text === "Grades reloaded successfully")).toBe(true);
    vi.runAllTimers();
    expect(isSyncSessionOpen()).toBe(false);
  });

  it("keeps ungrouped multi-step page syncs sequential", async () => {
    const order: string[] = [];
    let releaseFirst!: () => void;
    const firstStep = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      order.push(name);
      if (name === "first") await firstStep;
      return name;
    });

    const run = runPageSync({
      title: "Payments",
      steps: [{ op: "first" }, { op: "second" }],
    });
    expect(order).toEqual(["first"]);
    releaseFirst();
    await run;
    expect(order).toEqual(["first", "second"]);
  });

  it("advances progress as each step/group completes", async () => {
    const progressAtStart: number[] = [];
    vi.spyOn(syncEngine, "sync").mockImplementation(async () => {
      progressAtStart.push(getSyncSessionSnapshot().progress);
      return "ok";
    });

    await runPageSync({
      title: "Multi",
      steps: [{ op: "a" }, { op: "b" }, { op: "c" }, { op: "d" }],
    });

    expect(progressAtStart).toEqual([0, 25, 50, 75]);
    expect(getSyncSessionSnapshot().progress).toBe(100);
    expect(getSyncSessionSnapshot().outcome).toBe("success");
  });

  it("runs explicitly grouped page steps concurrently and waits for both before closing", async () => {
    const order: string[] = [];
    let releaseGroup!: () => void;
    const groupGate = new Promise<void>((resolve) => {
      releaseGroup = resolve;
    });
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      order.push(name);
      await groupGate;
      return name;
    });

    const run = runPageSync({
      title: "Curriculum & grade history",
      steps: [
        { op: "curriculum", parallelGroup: "integration" },
        { op: "all-grades", parallelGroup: "integration" },
      ],
    });
    expect(order).toEqual(["curriculum", "all-grades"]);
    expect(isSyncSessionOpen()).toBe(true);
    releaseGroup();
    await expect(run).resolves.toBe("all-grades");
    expect(getSyncSessionSnapshot().outcome).toBe("success");
    vi.runAllTimers();
    expect(isSyncSessionOpen()).toBe(false);
  });

  it("does not probe VTOP separately before a page sync", async () => {
    const ping = vi.spyOn(vtopHealth, "pingVtopDirectly");
    vi.spyOn(syncEngine, "sync").mockResolvedValue("ok");

    await runPageSync({ title: "Buses", steps: [{ op: "buses" }] });

    expect(ping).not.toHaveBeenCalled();
  });

  it("closes as an error and rethrows on failure", async () => {
    vi.spyOn(syncEngine, "sync").mockRejectedValue(new Error("VTOP busy"));
    await expect(runPageSync({ title: "Grades", steps: [{ op: "grades" }] })).rejects.toThrow("VTOP busy");
    // Error closes park the bar (closeSyncSession always settles at 100) but
    // mark the run failed so the sheet never shows the success tick.
    expect(getSyncSessionSnapshot().progress).toBe(100);
    expect(getSyncSessionSnapshot().outcome).toBe("error");
    expect(getSyncSessionSnapshot().lines.some((l) => l.text.includes("VTOP busy"))).toBe(true);
  });

  it("closes cleanly on abort without faking success", async () => {
    const abortErr = new DOMException("Aborted", "AbortError");
    vi.spyOn(syncEngine, "sync").mockRejectedValue(abortErr);
    const result = await runPageSync({ title: "Grades", steps: [{ op: "grades" }] });
    expect(result).toBeNull();
    expect(getSyncSessionSnapshot().outcome).toBe("error");
    expect(getSyncSessionSnapshot().lines.some((l) => l.text === "Sync cancelled.")).toBe(true);
    vi.runAllTimers();
    expect(isSyncSessionOpen()).toBe(false);
  });

  it("shows the offline notice and runs nothing when offline", async () => {
    const online = Object.getOwnPropertyDescriptor(window.navigator, "onLine");
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
    try {
      const spy = vi.spyOn(syncEngine, "sync");
      const result = await runPageSync({ title: "Grades", steps: [{ op: "grades" }] });
      expect(result).toBeNull();
      expect(spy).not.toHaveBeenCalled();
      expect(getSyncSessionSnapshot().notice).toBe("offline");
    } finally {
      if (online) Object.defineProperty(window.navigator, "onLine", online);
    }
  });
});

describe("per-screen ops exist", () => {
  it("circulars, curriculum and buses are registered with metadata", () => {
    for (const name of ["circulars", "curriculum", "buses", "schedule", "hostel"]) {
      const op = getOp(name);
      expect(op, name).toBeDefined();
      expect(op?.meta?.label, name).toBeTruthy();
    }
  });
});

describe("sync mode foreground scheduling", () => {
  it("runs monthly grade history and calendar requests concurrently", async () => {
    const targetOps = new Set(["grades", "all-grades", "calendar"]);
    let active = 0;
    let maxActive = 0;
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      if (targetOps.has(name)) {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await Promise.resolve();
        active -= 1;
      }
      return name;
    });

    await syncEngine.syncMode("monthly", { force: true }, { awaitBackground: true });

    expect(maxActive).toBe(3);
  });

  it("does not mutate returned results when background is not awaited (D3)", async () => {
    let releaseBg!: () => void;
    const bgGate = new Promise<void>((resolve) => {
      releaseBg = resolve;
    });
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      if (name !== "attendanceMarks") await bgGate;
      return name;
    });

    const res = await syncEngine.syncMode("daily", { force: true }, { awaitBackground: false });

    expect(res.results.map((r) => r.op)).toEqual(["attendanceMarks"]);
    expect(res.errors).toEqual([]);
    expect(res.aborted).toBe(false);

    releaseBg();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(res.results.map((r) => r.op)).toEqual(["attendanceMarks"]);
    expect(res.errors).toEqual([]);
  });

  it("does not launch background steps when aborted before background (D3)", async () => {
    const controller = new AbortController();
    const calls: string[] = [];
    vi.spyOn(syncEngine, "sync").mockImplementation(async (name: string) => {
      calls.push(name);
      if (name === "attendanceMarks") controller.abort();
      return name;
    });

    const res = await syncEngine.syncMode(
      "daily",
      { force: true },
      { awaitBackground: false, signal: controller.signal },
    );

    expect(calls).toEqual(["attendanceMarks"]);
    expect(res.aborted).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toEqual(["attendanceMarks"]);
  });
});
