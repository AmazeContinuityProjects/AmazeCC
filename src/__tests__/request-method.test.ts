import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, request } from "@/lib/sync-engine/request-layer";

const fetchMock = vi.fn();
const sent = (call = 0) => ({
  url: String(fetchMock.mock.calls[call][0]),
  method: fetchMock.mock.calls[call][1].method,
});

describe("request method", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset().mockImplementation(async () => Response.json({ success: true }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(["clubs/details", "cabshare/hubs", "social/semester"])("reads %s with GET", async (op) => {
    await apiRequest(op);
    expect(sent()).toEqual({ url: `https://api.amazecc.com/api/${op}`, method: "GET" });
  });

  it("reads the public event list from the cache, and from the API when the cache is down", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("{}", { status: 502 }));
    await apiRequest("events");
    expect(sent(0)).toEqual({ url: "https://cache.amazecc.com/events", method: "GET" });
    expect(sent(1)).toEqual({ url: "https://api.amazecc.com/api/events", method: "GET" });
  });

  it("sends POST for sync requests and bodies, and PATCH when asked", async () => {
    await request("grades", { semesterId: "X" }, { auth: "none" });
    await apiRequest("cabshare/match", { body: { trip_id: 1 } });
    await apiRequest("profile/phone", { method: "PATCH", body: { phone_number: null } });
    expect([0, 1, 2].map((i) => sent(i).method)).toEqual(["POST", "POST", "PATCH"]);
  });

  it("keeps POST for a route that accepts nothing else", async () => {
    await apiRequest("curves", { method: "GET" });
    expect(sent().method).toBe("POST");
  });
});
