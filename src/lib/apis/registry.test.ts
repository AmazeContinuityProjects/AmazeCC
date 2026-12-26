import { describe, it, expect } from "vitest";
import { resolveOperation, isFailoverStatus, listMounts, setPreferredMount } from "./registry";

describe("API registry", () => {
  it("mounts legacy before hono before unicc for allowlisted ops", () => {
    const chain = resolveOperation("attendance", "vtop");
    expect(chain.map((r) => r.mount.id)).toEqual(["legacy", "hono", "unicc"]);
    expect(chain[0].url).toBe("https://api.amazecc.com/api/attendance");
    expect(chain[1].url).toBe("https://backup.amazecc.com/api/attendance");
  });

  it("can switch to Hono centrally while retaining supported fallback endpoints", () => {
    setPreferredMount("hono");
    try {
      const chain = resolveOperation("attendance", "vtop");
      expect(chain.map((r) => r.mount.id)).toEqual(["hono", "legacy", "unicc"]);
      expect(chain.every((route) => (route.route.auth ?? "vtop") === "vtop")).toBe(true);
    } finally {
      setPreferredMount("auto");
    }
  });

  it("drops UniCC from the chain when it does not serve the op", () => {
    const chain = resolveOperation("whoami", "vtop");
    expect(chain.map((r) => r.mount.id)).toEqual(["legacy", "hono"]);
  });

  it("maps curves to Hono only because the legacy API has no curves route", () => {
    const chain = resolveOperation("curves", "vtop");
    expect(chain.map((r) => r.mount.id)).toEqual(["hono"]);
    expect(chain[0].route.path).toBe("/api/services/curves");
  });

  it("maps enroll to Hono only because the legacy API has no enroll route", () => {
    const chain = resolveOperation("enroll", "vtop");
    expect(chain.map((r) => r.mount.id)).toEqual(["hono"]);
    expect(chain[0].route.path).toBe("/api/services/enroll");
  });

  it("diverts public GETs to the cache worker, never to legacy first", () => {
    const chain = resolveOperation("buses", "none");
    expect(chain[0].mount.id).toBe("cache");
    expect(chain[0].method).toBe("GET");
    expect(chain[0].route.path).toBe("/transport/buses");
  });

  it("diverts fresher-resources to the cache worker", () => {
    const chain = resolveOperation("fresher-resources", "none");
    expect(chain[0].mount.id).toBe("cache");
  });

  it("reads the public event list from the cache, then from the API", () => {
    const chain = resolveOperation("events", "none");
    expect(chain.map((r) => r.mount.id)).toEqual(["cache", "legacy"]);
    expect(chain[0].url).toBe("https://cache.amazecc.com/events");
  });

  it.each(["events/profile", "events/register", "events/login"])("never sends %s to the cache", (op) => {
    for (const auth of ["none", "eventhub"] as const) {
      expect(resolveOperation(op, auth).map((r) => r.mount.id)).not.toContain("cache");
    }
  });

  it.each(["status", "health"])("resolves %s as a public GET on both API mounts", (operation) => {
    expect(
      resolveOperation(operation, "none").map(({ mount, method, url, route }) => ({
        mount: mount.id,
        method,
        url,
        auth: route.auth,
      })),
    ).toEqual([
      { mount: "legacy", method: "GET", url: `https://api.amazecc.com/api/${operation}`, auth: "none" },
      { mount: "hono", method: "GET", url: `https://backup.amazecc.com/api/${operation}`, auth: "none" },
    ]);
  });

  it("routes login to the primary legacy mount (forwards creds from caller)", () => {
    const chain = resolveOperation("login", "none");
    expect(chain[0].mount.id).toBe("legacy");
  });

  it.each(["cabshare/auth", "social/people", "profile/phone"])("signs %s with Amaze ID on both AmazeCC hosts", (op) => {
    const chain = resolveOperation(op, "amazeId");
    expect(chain.map((r) => [r.mount.id, r.route.path, r.route.auth])).toEqual([
      ["legacy", `/api/${op}`, "amazeId"],
      ["hono", `/api/${op}`, "amazeId"],
    ]);
  });

  it("never puts UniCC in front of an AmazeCC host; allowlist only", () => {
    const chain = resolveOperation("events", "vtop");
    expect(chain.map((r) => r.mount.id)).toEqual(["legacy"]);
    expect(chain.find((r) => r.mount.id === "unicc")).toBeUndefined();
  });

  it("marks failover statuses correctly (5xx only, never 4xx)", () => {
    expect(isFailoverStatus(500)).toBe(true);
    expect(isFailoverStatus(502)).toBe(true);
    expect(isFailoverStatus(503)).toBe(true);
    expect(isFailoverStatus(504)).toBe(true);
    expect(isFailoverStatus(401)).toBe(false);
    expect(isFailoverStatus(404)).toBe(false);
    expect(isFailoverStatus(200)).toBe(false);
  });

  it("lists mounts in priority order with titles", () => {
    const mounts = listMounts();
    expect(mounts.map((m) => m.id)).toEqual(["cache", "legacy", "hono", "unicc"]);
    expect(mounts.every((m) => m.baseUrl.startsWith("https://"))).toBe(true);
  });
});
