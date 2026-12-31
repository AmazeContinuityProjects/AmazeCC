// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { getDefaultStore } from "jotai";
import { activeTabAtom, activeToolsSubTabAtom, hostelActiveSubTabAtom } from "@/store/uiAtoms";
import { DashboardNavigatorProvider } from "@/components/custom/dashboard/DashboardNavigator";

const store = getDefaultStore();
const open = () => render(<DashboardNavigatorProvider>{null}</DashboardNavigatorProvider>);

beforeEach(() => {
  store.set(activeToolsSubTabAtom, "overview");
  store.set(hostelActiveSubTabAtom, "mess");
});

describe("a saved screen that was removed", () => {
  it.each(["payments", "libraries", "events", "friend-finder", "paper-scanner", "student-report", "more", "cabshare"])(
    "opens Home instead of %s",
    (tab) => {
      store.set(activeTabAtom, tab);
      open();
      expect(store.get(activeTabAtom)).toBe("home");
    },
  );

  it.each(["tasks", "qbank", "social", "cabshare"])(
    "opens Home instead of the %s tool, and leaves other tools alone",
    (tool) => {
      store.set(activeTabAtom, "tools");
      open();
      expect(store.get(activeTabAtom)).toBe("tools");
      store.set(activeToolsSubTabAtom, tool);
      open();
      expect(store.get(activeTabAtom)).toBe("home");
    },
  );

  it.each(["overview", "leave", "counselling", "payment"])("opens the mess menu instead of hostel %s", (page) => {
    store.set(activeTabAtom, "hostel");
    store.set(hostelActiveSubTabAtom, page);
    open();
    expect(store.get(hostelActiveSubTabAtom)).toBe("mess");
  });
});
