import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import TasksPanel from "@/components/custom/tasks/TasksPanel";
import { resolveScreen } from "@/lib/designSystem";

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

describe("TasksPanel (redesign extra, both design systems)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("renders and adds/toggles a task", () => {
    render(<TasksPanel />);
    const input = screen.getByLabelText("New task");
    fireEvent.change(input, { target: { value: "Buy milk" } });
    fireEvent.click(screen.getByLabelText("Add task"));
    expect(screen.getByText("Buy milk")).toBeTruthy();
    expect(screen.getByText("1 open")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Mark done"));
    expect(screen.getByText("0 open")).toBeTruthy();
  });

  it("home screen tasks feature is enabled by default and can be disabled", () => {
    const enabled = resolveScreen("home", "neobrutalism");
    expect(enabled?.enabledFeatures).toContain("tasks");
    const disabled = resolveScreen("home", "classic", { tasks: { enabled: false } });
    expect(disabled?.enabledFeatures).not.toContain("tasks");
  });
});
