import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import SimplifiedMobileHome from "../components/custom/mobile/SimplifiedMobileHome";
import { closeSyncSession, LAST_SYNC_EVENT, LAST_SYNC_KEY, openSyncSession } from "../lib/sync-engine/sync-session";
import { installLocalStorage } from "./helpers/localStorage";

const props = {
  attendanceData: { attendance: [] },
  marksData: {},
  hostelData: {},
  moodleData: [],
  calendarData: { calendars: [] },
  ScheduleData: { Schedule: {} },
  settings: {},
  setSettings: vi.fn(),
  IDs: {},
  setActiveTab: vi.fn(),
  setActiveSubTab: vi.fn(),
  setActiveAttendanceSubTab: vi.fn(),
  handleReloadRequest: vi.fn(),
  onOpenCommandPalette: vi.fn(),
} as any;

beforeEach(() => {
  installLocalStorage().clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 8, 29, 10));
  openSyncSession("Reset sync state");
  closeSyncSession(0, "success");
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

describe("Home sync metadata", () => {
  it("shows a failure without inventing a last-success timestamp", () => {
    render(<SimplifiedMobileHome {...props} />);
    const syncButton = screen.getByRole("button", { name: "Sync Data from VTOP" });
    act(() => {
      openSyncSession("Test sync");
      closeSyncSession(0, "error");
    });
    expect(within(syncButton).getByText("Failed")).toBeTruthy();
    expect(within(syncButton).getByText("Last sync failed")).toBeTruthy();
    expect(syncButton.querySelector('[aria-hidden="true"].rounded-full')?.className).toContain("bg-danger");
  });

  it("uses the saved timestamp and refreshes after a sync event", () => {
    localStorage.setItem(LAST_SYNC_KEY, String(Date.now() - 33 * 60_000));
    render(<SimplifiedMobileHome {...props} />);
    const syncButton = screen.getByRole("button", { name: "Sync Data from VTOP" });
    expect(within(syncButton).getByText("33m")).toBeTruthy();
    const dot = syncButton.querySelector('[aria-hidden="true"].rounded-full');
    expect(dot?.className).toContain("bg-mint");
    expect(within(syncButton).getByText("Last synced 33 minutes ago")).toBeTruthy();
    expect(screen.queryByText(/^Synced 33 min ago$/)).toBeNull();
    act(() => vi.advanceTimersByTime(60_000));
    expect(within(syncButton).getByText("34m")).toBeTruthy();
    act(() => {
      localStorage.setItem(LAST_SYNC_KEY, String(Date.now() - 25 * 60 * 60_000));
      window.dispatchEvent(new Event(LAST_SYNC_EVENT));
    });
    expect(within(syncButton).getByText("1d")).toBeTruthy();
    expect(dot?.className).toContain("bg-warning");
    act(() => {
      openSyncSession("Test sync");
      closeSyncSession(0, "error");
    });
    expect(dot?.className).toContain("bg-danger");
    expect(within(syncButton).getByText(/Last sync failed/)).toBeTruthy();
    act(() => {
      openSyncSession("Test sync");
      closeSyncSession(0, "success");
    });
    expect(within(syncButton).getByText("now")).toBeTruthy();
    expect(dot?.className).toContain("bg-mint");
    expect(within(syncButton).getByText("Last synced just now")).toBeTruthy();
    fireEvent.click(syncButton);
    expect(props.handleReloadRequest).toHaveBeenCalledTimes(1);
  });
});
