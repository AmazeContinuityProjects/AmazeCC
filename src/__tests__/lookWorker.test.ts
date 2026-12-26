import { describe, expect, it, vi } from "vitest";
import { handle } from "../../workers/look/worker.js";

const env = { NEW_LOOK_URL: "https://new.example", NEW_LOOK_END: "2027-01-05T00:00:00+05:30" };
const during = Date.parse("2026-12-30T10:00:00+05:30");
const after = Date.parse("2027-01-05T00:00:01+05:30");
const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/html", "cache-control": "max-age=600" } });
const site = () => vi.fn(async (r: Request) => html(new URL(r.url).host));
const get = (path: string, look = "") =>
  new Request(`https://amazecc.com${path}`, { headers: { cookie: `secret=1${look ? `; amazecc_look=${look}` : ""}` } });

describe("look Worker", () => {
  it("shows the normal site unless the student chose the new look", async () => {
    expect(await (await handle(get("/"), env, site(), during)).text()).toBe("amazecc.com");
    expect(await (await handle(get("/", "newer"), env, site(), during)).text()).toBe("amazecc.com");
    const res = await handle(get("/", "new"), env, site(), during);
    expect(await res.text()).toBe("new.example");
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
  });

  it("never passes the student's cookies to the redesign's host", async () => {
    const f = site();
    await handle(get("/marks/?a=1", "new"), env, f, during);
    const sent = f.mock.calls[0][0];
    expect(sent.url).toBe("https://new.example/marks/?a=1");
    expect(sent.headers.get("cookie")).toBeNull();
  });

  it("goes back to the normal site after the end date, and says so", async () => {
    expect(await (await handle(get("/", "new"), env, site(), after)).text()).toBe("amazecc.com");
    expect(await (await handle(get("/__look"), env, site(), after)).json()).toEqual({ available: false, until: null });
    expect(await (await handle(get("/__look"), env, site(), during)).json()).toMatchObject({ available: true });
  });

  it("uses the normal site when the redesign's host fails", async () => {
    const f = vi.fn(async (r: Request) => (r.url.includes("new.example") ? html("broken", 503) : html("normal")));
    expect(await (await handle(get("/", "new"), env, f, during)).text()).toBe("normal");
    const down = vi.fn(async (r: Request) => {
      if (r.url.includes("new.example")) throw new Error("down");
      return html("normal");
    });
    expect(await (await handle(get("/", "new"), env, down, during)).text()).toBe("normal");
  });

  it("keeps redirects on amazecc.com, and domain checks and form posts on the normal site", async () => {
    const f = vi.fn(async (r: Request) =>
      r.url.includes("new.example")
        ? new Response(null, { status: 308, headers: { location: "https://new.example/privacy/" } })
        : html("normal"),
    );
    expect((await handle(get("/privacy", "new"), env, f, during)).headers.get("location")).toBe("/privacy/");
    expect(await (await handle(get("/.well-known/assetlinks.json", "new"), env, f, during)).text()).toBe("normal");
    const post = new Request("https://amazecc.com/share", {
      method: "POST",
      body: "x",
      headers: { cookie: "amazecc_look=new" },
    });
    expect(await (await handle(post, env, f, during)).text()).toBe("normal");
  });

  it("still serves the redesign's files to a page left open after switching back", async () => {
    expect(await (await handle(get("/new/_next/static/a.js"), env, site(), during)).text()).toBe("new.example");
  });
});
