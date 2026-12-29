import { afterEach, describe, expect, it, vi } from "vitest";
import { type Checks, verdict, vtopState } from "../lib/serviceStatus";
import { askServerAboutVtop, pingVtopDirectly } from "../lib/vtopHealth";

const FINE: Checks = {
  online: true,
  api: "up",
  vtopHere: true,
  vtopServer: { up: true, lastAnswer: null },
  campus: "up",
};
const title = (more: Partial<Checks>) => verdict({ ...FINE, ...more }).title;

afterEach(() => vi.unstubAllGlobals());

describe("what the status page says", () => {
  it("names the one thing that is wrong, nearest to the student first", () => {
    expect(title({})).toBe("Everything works");
    expect(title({ online: false, api: "down", vtopServer: null, vtopHere: false })).toBe("You're offline");
    expect(title({ api: "down", vtopServer: null, vtopHere: false })).toBe("AmazeCC can't sync right now");
    expect(title({ vtopServer: { up: false, lastAnswer: null } })).toBe("VTOP is down");
    expect(title({ campus: "down" })).toBe("Some extras aren't loading");
    expect(title({ api: "slow" })).toBe("Working, but slow");
    expect(title({ campus: "checking" })).toBe("Checking…");
  });

  it("does not call VTOP down because this browser refuses it", () => {
    expect(title({ vtopHere: false })).toBe("Everything works");
    expect(vtopState({ ...FINE, vtopHere: false, vtopServer: null })).toBe("unsure");
    expect(title({ vtopHere: false, vtopServer: null })).toBe("VTOP may be down");
  });
});

describe("since when VTOP is down", () => {
  const now = new Date(2026, 11, 29, 18, 0);
  const detail = (lastAnswer: Date | null) => verdict({ ...FINE, vtopServer: { up: false, lastAnswer } }, now).detail;

  it("gives the time, the day when it was not today, or nothing", () => {
    expect(detail(new Date(2026, 11, 29, 16, 20))).toMatch(/last answered at (16:20|0?4:20\sPM)\. /i);
    expect(detail(new Date(2026, 11, 28, 23, 5))).toMatch(/(23:05|11:05\sPM) on .*28/i);
    expect(detail(null)).toMatch(/^This is VIT's website/);
  });
});

describe("asking our server about VTOP", () => {
  const server = (answer: () => Response) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("vtopcc")) throw new TypeError("certificate");
        return answer();
      }),
    );

  it("believes the server when the device cannot open VTOP", async () => {
    server(() => Response.json({ vtop: "up" }));
    expect(await pingVtopDirectly(50)).toBe(true);
    server(() => Response.json({ vtop: "down" }));
    expect(await pingVtopDirectly(50)).toBe(false);
  });

  it("has no opinion when the server does not know the question", async () => {
    server(() => new Response("", { status: 404 }));
    expect(await askServerAboutVtop(50)).toBeNull();
    expect(await pingVtopDirectly(50)).toBe(false);
  });
});
