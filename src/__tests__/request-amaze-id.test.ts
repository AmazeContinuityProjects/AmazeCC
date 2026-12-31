import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ token: vi.fn(), proof: vi.fn() }));
vi.mock("@/lib/oauth2", async (original) => ({
  ...(await original<typeof import("@/lib/oauth2")>()),
  getValidAccessToken: m.token,
}));
vi.mock("@/lib/dpop", async (original) => ({
  ...(await original<typeof import("@/lib/dpop")>()),
  dpopProof: m.proof,
}));
import { apiRequest, request } from "@/lib/sync-engine/request-layer";

const fetchMock = vi.fn();
const sent = (call = 0) => {
  const [url, init] = fetchMock.mock.calls[call];
  return { url: String(url), method: init.method, headers: new Headers(init.headers) };
};

describe("Amaze ID on requests", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset().mockImplementation(async () => Response.json({ success: true }));
    m.token.mockReset().mockResolvedValue("tok");
    m.proof.mockReset().mockImplementation(async (method: string, url: string) => `${method} ${url}`);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("signs cab-share requests, including PATCH and queries", async () => {
    await apiRequest("cabshare/trips?date=2027-01-01");
    expect(sent().headers.get("authorization")).toBe("DPoP tok");
    // htu excludes the query string (RFC 9449), matching the API's check.
    expect(sent().headers.get("dpop")).toBe("GET https://api.amazecc.com/api/cabshare/trips");
    await apiRequest("profile/phone", { method: "PATCH", body: { phone_number: null } });
    expect(sent(1)).toMatchObject({ method: "PATCH" });
    expect(sent(1).headers.get("dpop")).toBe("PATCH https://api.amazecc.com/api/profile/phone");
  });

  it("makes a new proof for the backup host", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("{}", { status: 503 }));
    await apiRequest("cabshare/hubs");
    expect(sent(1).url).toContain("backup.amazecc.com");
    expect(sent(1).headers.get("dpop")).toBe("GET https://backup.amazecc.com/api/cabshare/hubs");
  });

  it("sends no Amaze ID to VTOP routes, or when signed out", async () => {
    await request("grades", {}, { auth: "none" });
    expect(sent().headers.has("authorization")).toBe(false);
    m.token.mockResolvedValue(null);
    await apiRequest("cabshare/hubs");
    expect(sent(1).headers.has("authorization")).toBe(false);
    expect(m.proof).not.toHaveBeenCalled();
  });
});
