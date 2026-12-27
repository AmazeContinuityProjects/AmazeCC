import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AppLockPanel from "@/components/custom/security/AppLockPanel";
import AppLockGate from "@/components/custom/security/AppLockGate";
import { setPin, lockNow, isLocked, hasPin, clearPin } from "@/components/custom/security/appLock";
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

describe("App lock (redesign extra, both design systems)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
  });

  it("sets PIN and unlocks via gate", async () => {
    setPin("1234");
    lockNow();
    expect(hasPin()).toBe(true);
    expect(isLocked()).toBe(true);

    render(
      <AppLockGate enabled={true}>
        <div>secret-home</div>
      </AppLockGate>,
    );

    expect(screen.queryByText("secret-home")).toBeNull();
    fireEvent.change(screen.getByLabelText("Unlock PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByText("Unlock"));
    expect(screen.getByText("secret-home")).toBeTruthy();
  });

  it("rejects wrong PIN and allows when disabled/no pin", () => {
    setPin("1234");
    lockNow();
    render(
      <AppLockGate enabled={true}>
        <div>secret-home</div>
      </AppLockGate>,
    );
    fireEvent.change(screen.getByLabelText("Unlock PIN"), { target: { value: "0000" } });
    fireEvent.click(screen.getByText("Unlock"));
    expect(screen.getByText("Incorrect PIN.")).toBeTruthy();
    expect(screen.queryByText("secret-home")).toBeNull();

    clearPin();
    // rerender by rendering a fresh gate instance
    render(
      <AppLockGate enabled={true}>
        <div>now-visible</div>
      </AppLockGate>,
    );
    expect(screen.getByText("now-visible")).toBeTruthy();
  });

  it("panel can set a PIN and settings screen gates app-lock feature", () => {
    render(<AppLockPanel />);
    fireEvent.change(screen.getByLabelText("App lock PIN"), { target: { value: "9999" } });
    fireEvent.click(screen.getByText("Set PIN"));
    expect(hasPin()).toBe(true);

    const enabled = resolveScreen("settings", "neobrutalism");
    expect(enabled?.features).toContain("app-lock");
    const disabled = resolveScreen("settings", "classic", { "app-lock": { enabled: false } });
    expect(disabled?.enabledFeatures).not.toContain("app-lock");
  });
});
