import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookStatus, switchLook } from "@/lib/lookSwitch";

const until = new Date(Date.now() + 86_400_000);
const setWorker = (reg: unknown) =>
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => reg },
  });

class FakeWorker extends EventTarget {
  state = "installing";
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

describe("switching the look", () => {
  beforeEach(() => {
    document.cookie = "amazecc_look=; path=/; max-age=0";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reloads only after the other version's offline worker is ready", async () => {
    const worker = new FakeWorker();
    const reg = Object.assign(new EventTarget(), {
      active: {},
      installing: worker,
      waiting: null,
      update: async () => {},
    });
    setWorker(reg);
    const reload = vi.fn();
    const done = switchLook("new", until, reload);
    await new Promise((r) => setTimeout(r, 20));
    expect(document.cookie).toContain("amazecc_look=new");
    expect(reload).not.toHaveBeenCalled();
    worker.become("activated");
    await done;
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when the new version cannot be installed", async () => {
    const worker = new FakeWorker();
    setWorker(
      Object.assign(new EventTarget(), { active: {}, installing: worker, waiting: null, update: async () => {} }),
    );
    const reload = vi.fn();
    const done = switchLook("new", until, reload);
    const failed = expect(done).rejects.toThrow("install failed");
    await new Promise((r) => setTimeout(r, 20));
    worker.become("redundant");
    await failed;
    expect(reload).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain("amazecc_look=new");
  });

  it("hides the offer when the switch is not running", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 404 }));
    expect(await lookStatus()).toBeNull();
    vi.stubGlobal("fetch", async () => Response.json({ available: true, until: until.toISOString() }));
    expect((await lookStatus())?.until.getTime()).toBe(until.getTime());
  });
});
