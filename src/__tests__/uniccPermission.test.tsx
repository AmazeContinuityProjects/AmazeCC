import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { installLocalStorage } from "./helpers/localStorage";

const HOSTS = { ours: "api.amazecc.com", backup: "backup.amazecc.com", unicc: "api-unicc.arya22.dev" };

async function load() {
  vi.resetModules();
  const permission = await import("@/lib/uniccPermission");
  const layer = await import("@/lib/sync-engine/request-layer");
  layer.setAuthProvider(async () => ({ cookies: "SESSION", csrf: "x", authorizedID: "x" }));
  return { ...permission, request: layer.request };
}

describe("UniCC permission", () => {
  let asked: string[];
  beforeEach(() => {
    installLocalStorage();
    asked = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        asked.push(new URL(url).host);
        return url.includes("unicc")
          ? Response.json({ success: true, from: "unicc" })
          : new Response("{}", { status: 503 });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  const sync = (request: (p: string, b: unknown, o: object) => Promise<any>, op = "grades") =>
    request(op, {}, { auth: "vtop", retry: { max: 3, baseMs: 1 } });

  it("sends nothing to UniCC until the student agrees", async () => {
    const m = await load();
    m.subscribeUniccPermission(() => {});
    const pending = sync(m.request);
    await vi.waitFor(() => expect(m.isUniccQuestionOpen()).toBe(true));
    expect(asked).toEqual([HOSTS.ours, HOSTS.backup]);
    m.answerUnicc("once");
    expect(await pending).toMatchObject({ from: "unicc" });
    expect(asked).toEqual([HOSTS.ours, HOSTS.backup, HOSTS.unicc]);
  });

  it("stops without UniCC on a no, and does not nag", async () => {
    const m = await load();
    m.subscribeUniccPermission(() => {});
    const pending = sync(m.request);
    const failed = expect(pending).rejects.toThrow("503");
    await vi.waitFor(() => expect(m.isUniccQuestionOpen()).toBe(true));
    m.answerUnicc("no");
    await failed;
    await expect(sync(m.request, "hostel")).rejects.toThrow("503");
    expect(m.isUniccQuestionOpen()).toBe(false);
    expect(asked).not.toContain(HOSTS.unicc);
  });

  it("asks once for requests that fail together", async () => {
    const m = await load();
    m.subscribeUniccPermission(() => {});
    const both = Promise.all([sync(m.request), sync(m.request, "hostel")]);
    await vi.waitFor(() => expect(asked).toHaveLength(4));
    await vi.waitFor(() => expect(m.isUniccQuestionOpen()).toBe(true));
    m.answerUnicc("once");
    await both;
    expect(asked.filter((h) => h === HOSTS.unicc)).toHaveLength(2);
  });

  it("treats a screen that cannot ask as a no", async () => {
    const m = await load();
    await expect(sync(m.request)).rejects.toThrow("503");
    expect(asked).not.toContain(HOSTS.unicc);
  });

  it("remembers always, and can take it back", async () => {
    let m = await load();
    m.answerUnicc("always");
    m = await load();
    expect(m.isUniccAllowed()).toBe(true);
    m.withdrawUniccPermission();
    expect(m.isUniccAllowed()).toBe(false);
    m = await load();
    expect(m.isUniccAllowed()).toBe(false);
  });

  it("asks even when UniCC is first in the server order", async () => {
    localStorage.setItem("amazecc_api_pref", "unicc");
    const m = await load();
    await expect(sync(m.request)).rejects.toThrow();
    expect(asked).not.toContain(HOSTS.unicc);
    expect(asked).toContain(HOSTS.ours);
  });

  it.each([
    ["lms-data", { username: "u", pass: "MOODLE" }, "vtop"],
    ["login", { username: "u", password: "VTOP" }, "none"],
  ])("never sends the %s password to UniCC, even when allowed and first", async (op, body, auth) => {
    localStorage.setItem("amazecc_api_pref", "unicc");
    const m = await load();
    m.answerUnicc("always");
    await expect(m.request(op, body, { auth, retry: { max: 3, baseMs: 1 } } as never)).rejects.toThrow();
    expect(asked).toContain(HOSTS.ours);
    expect(asked).not.toContain(HOSTS.unicc);
  });

  it("shows the question and passes on the answer", async () => {
    vi.resetModules();
    const m = await import("@/lib/uniccPermission");
    const { default: Sheet } = await import("@/components/custom/shared/UniccPermissionSheet");
    render(<Sheet />);
    let answer!: Promise<boolean>;
    act(() => void (answer = m.askToUseUnicc()));
    expect(await screen.findByText(/would receive your current/)).toBeTruthy();
    fireEvent.click(screen.getByText("Not now"));
    expect(await answer).toBe(false);
  });
});
