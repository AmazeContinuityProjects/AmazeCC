import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SECTIONS } from "../components/custom/header/settings/sections";
import {
  BottomBarSettings,
  DataSettings,
  HomePrivacySettings,
  LeaveOutSettings,
  SemesterSettings,
  SyncSettings,
} from "../components/custom/header/settings/SettingsScreens";
import { SyncModeEditorContent } from "../components/custom/shared/SyncModeEditor";
import { listMounts, preferMount } from "../lib/apis/registry";
import { getOp } from "../lib/sync-engine/operation-registry";
import "../lib/sync-engine/operations";
import { SYNC_ITEMS } from "../lib/sync-engine/syncItems";
import { BUILT_IN_MODES, loadCadenceOverrides } from "../lib/sync-engine/sync-modes";

beforeEach(() => localStorage.clear());

describe("settings pages", () => {
  it("picking the main server works after another server was put first", () => {
    preferMount("hono");
    render(<DataSettings syncValue="Full" onOpen={vi.fn()} />);
    expect(screen.getByRole("radio", { name: /Backup server/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: /Main server/ }));
    expect(screen.getByRole("radio", { name: /Main server/ }).getAttribute("aria-checked")).toBe("true");
    expect(listMounts().find((m) => m.id !== "cache")?.id).toBe("legacy");
  });

  it("removed pages left in the saved bottom bar do not use up a place", () => {
    const update = vi.fn();
    render(
      <BottomBarSettings settings={{ pinnedNavTabs: ["gone1", "gone2", "gone3", "academics"] }} update={update} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar", pressed: false }));
    expect(update).toHaveBeenCalledWith("pinnedNavTabs", ["academics", "attendance"]);
  });

  it("shows how to hide the CGPA only while privacy mode is on", () => {
    const props = { update: vi.fn(), setSettings: vi.fn() };
    const { rerender } = render(<HomePrivacySettings settings={{ privacyMode: false }} {...props} />);
    expect(screen.queryByText("CGPA card on Home")).toBeNull();
    rerender(<HomePrivacySettings settings={{ privacyMode: true }} {...props} />);
    expect(screen.getByText("CGPA card on Home")).toBeTruthy();
  });

  it("keeps an attendance goal that is not one of the usual ones", () => {
    render(
      <SemesterSettings
        settings={{ targetAttendance: 70 }}
        update={vi.fn()}
        semester="CH20262705"
        selectedSemester="CH20262705"
        onSelectSemester={vi.fn()}
        onSwitchSemester={vi.fn()}
        residentialStatus="dayscholar"
      />,
    );
    expect(screen.getByRole("button", { name: "70%", pressed: true })).toBeTruthy();
    expect(screen.queryByText("Only this week's mess menu")).toBeNull();
    expect(screen.queryByText("Switch and sync")).toBeNull();
  });

  it("changes what the Sync button gets", () => {
    const update = vi.fn();
    render(<SyncSettings settings={{}} update={update} customModes={[]} onOpen={vi.fn()} />);
    expect(screen.getByRole("radio", { name: /Full sync/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: /^Attendance sync/ }));
    expect(update).toHaveBeenCalledWith("defaultSyncMode", "daily");
  });

  it("names every sync item, and each one is real", () => {
    for (const item of SYNC_ITEMS) expect(getOp(item.op), item.op).toBeTruthy();
    const named = new Set(SYNC_ITEMS.map((i) => i.op));
    const used = new Set(BUILT_IN_MODES.flatMap((m) => m.steps.map((s) => s.op)));
    // This tree still ships Event Hub and Social, so both stay pickable.
    expect([...used].filter((op) => !named.has(op))).toEqual([]);
  });

  it("makes a sync from the picked things", () => {
    const onChanged = vi.fn();
    render(<SyncModeEditorContent onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "New sync" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Exam week" } });
    fireEvent.click(screen.getByRole("button", { name: "Moodle" }));
    fireEvent.click(screen.getByRole("button", { name: "Make sync" }));
    expect(onChanged.mock.calls[0][0][0]).toMatchObject({
      label: "Exam week",
      steps: [{ op: "attendanceMarks" }, { op: "lms" }],
    });
    expect(screen.getByText("Attendance & marks, Moodle")).toBeTruthy();
  });

  it("leaves things out of the built-in syncs and brings them back", () => {
    render(<LeaveOutSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Bus routes" }));
    expect(loadCadenceOverrides().buses).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Get everything" }));
    expect(loadCadenceOverrides()).toEqual({});
    expect(screen.getByText("Nothing is left out")).toBeTruthy();
  });

  it("lists each page once", () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
  });
});

describe("past semesters", () => {
  it("saves attendance and marks from the server's answer, and asks once per semester", async () => {
    const request = vi.fn(async () => ({
      attRes: { attendance: [{ courseCode: "BCSE101E" }] },
      marksRes: { courses: [{ courseCode: "BCSE101E" }] },
    }));
    const args = { semesterId: "NOW", allGradesRes: { grades: { NOW: {}, OLD: {} } } };
    await getOp("pastAttendance")!.run({ request } as any, args);
    await getOp("pastAttendance")!.run({ request } as any, args);
    expect(request).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("frozen_att_OLD")).toContain("BCSE101E");
    expect(localStorage.getItem("frozen_marks_OLD")).toContain("BCSE101E");
  });
});
