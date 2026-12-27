import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BorrowedBooksPanel from "@/components/custom/libraries/BorrowedBooksPanel";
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

describe("BorrowedBooksPanel (redesign extra, both design systems)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("renders and adds/removes a borrowed book", () => {
    render(<BorrowedBooksPanel />);
    fireEvent.change(screen.getByLabelText("Book title"), { target: { value: "Clean Code" } });
    fireEvent.click(screen.getByLabelText("Add borrowed book"));
    expect(screen.getByText("Clean Code")).toBeTruthy();
    expect(screen.getByText("1 borrowed")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Remove book"));
    expect(screen.queryByText("Clean Code")).toBeNull();
  });

  it("libraries screen includes borrowed-books and can be gated", () => {
    const enabled = resolveScreen("libraries", "neobrutalism");
    expect(enabled?.features).toContain("borrowed-books");
    const disabled = resolveScreen("libraries", "classic", { "borrowed-books": { enabled: false } });
    expect(disabled?.enabledFeatures).not.toContain("borrowed-books");
  });
});
