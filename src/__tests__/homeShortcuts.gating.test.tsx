import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import HomeShortcuts from "@/components/custom/mobile/HomeShortcuts";

function ensureLocalStorage() {
  if (typeof localStorage !== "undefined" && typeof localStorage.clear === "function") return;
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
}

const ALL = [
  { key: "timetable", label: "Timetable", Icon: () => null, onClick: () => {} },
  { key: "grades", label: "Grades", Icon: () => null, onClick: () => {} },
];

describe("HomeShortcuts (quick-actions surface)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("renders when enabled and hides when quick-actions disabled", () => {
    const { rerender, container } = render(<HomeShortcuts all={ALL} enabled={true} />);
    expect(screen.getByRole("navigation", { name: "Shortcuts" })).toBeTruthy();

    rerender(<HomeShortcuts all={ALL} enabled={false} />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Shortcuts" })).toBeNull();
  });

  it("defaults to enabled (fail-open) when prop omitted", () => {
    render(<HomeShortcuts all={ALL} />);
    expect(screen.getByRole("navigation", { name: "Shortcuts" })).toBeTruthy();
  });
});
