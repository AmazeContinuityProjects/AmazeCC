import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getDefaultStore } from "jotai";
import { defaultSettings, LATEST_SEMESTER_ID, settingsAtom } from "@/store/settingsAtoms";
import LatestSemesterPrompt from "../components/custom/app/LatestSemesterPrompt";

/**
 * The default term moved from Fall 2026-27 (`CH20262701`, the old
 * `length - 2` entry) to Winter 2026-27 (`CH20262705`). Existing installs that
 * still carry the older term are the ones the sheet is for; fresh installs open
 * on the latest term and are never asked.
 */

function installLocalStorage() {
  const map = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "localStorage", { value: stub, configurable: true, writable: true });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", { value: stub, configurable: true, writable: true });
  }
  return stub;
}

const store = installLocalStorage();
const jotaiStore = getDefaultStore();

beforeEach(() => {
  store.clear();
  jotaiStore.set(settingsAtom, { ...defaultSettings, currSemesterID: "CH20262701" });
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

describe("default semester", () => {
  it("opens fresh installs on Winter 2026-27", () => {
    expect(LATEST_SEMESTER_ID).toBe("CH20262705");
    expect(defaultSettings.currSemesterID).toBe("CH20262705");
  });
});

describe("LatestSemesterPrompt", () => {
  it("asks a saved user who is still on an older semester", async () => {
    const onSwitch = vi.fn();
    render(<LatestSemesterPrompt enabled onSwitch={onSwitch} />);

    expect(await screen.findByText("Switch to the latest semester?")).toBeTruthy();
    expect(screen.getByText(/Winter 2026-27 \(CH20262705\) is now available/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Switch to Winter 2026-27/ })).toBeTruthy();
    expect(onSwitch).not.toHaveBeenCalled();
  });

  it("stays quiet for a fresh install already on the latest semester", () => {
    jotaiStore.set(settingsAtom, { ...defaultSettings, currSemesterID: LATEST_SEMESTER_ID });
    render(<LatestSemesterPrompt enabled onSwitch={() => {}} />);
    expect(screen.queryByText("Switch to the latest semester?")).toBeNull();
  });

  it("does not ask over the sign-in/onboarding hero", () => {
    render(<LatestSemesterPrompt enabled={false} onSwitch={() => {}} />);
    expect(screen.queryByText("Switch to the latest semester?")).toBeNull();
  });

  it("hands the switch to the shell and closes the sheet", async () => {
    const onSwitch = vi.fn();
    render(<LatestSemesterPrompt enabled onSwitch={onSwitch} />);

    fireEvent.click(await screen.findByRole("button", { name: /Switch to Winter 2026-27/ }));

    expect(onSwitch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Switch to the latest semester?")).toBeNull();
    expect(store.getItem("latest_semester_prompt_declined")).toBeNull();
  });

  it("remembers a decline for this term and does not nag again", async () => {
    const onSwitch = vi.fn();
    const first = render(<LatestSemesterPrompt enabled onSwitch={onSwitch} />);
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    expect(screen.queryByText("Switch to the latest semester?")).toBeNull();
    first.unmount();

    render(<LatestSemesterPrompt enabled onSwitch={onSwitch} />);
    expect(screen.queryByText("Switch to the latest semester?")).toBeNull();
    expect(JSON.parse(store.getItem("latest_semester_prompt_declined")!)).toBe(LATEST_SEMESTER_ID);
    expect(onSwitch).not.toHaveBeenCalled();
  });
});
