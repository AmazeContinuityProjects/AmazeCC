import { afterEach, describe, expect, it, vi } from "vitest";
import { setPreferredMount } from "../lib/apis/registry";
import { apiRequest } from "../lib/sync-engine/request-layer";

afterEach(() => {
  setPreferredMount("auto");
  vi.unstubAllGlobals();
});

describe("API health requests", () => {
  it.each([
    ["legacy", "https://api.amazecc.com"],
    ["hono", "https://backup.amazecc.com"],
  ])("sends status and health as GET through the %s mount", async (mount, base) => {
    setPreferredMount(mount);
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"text":"API is working"}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    for (const operation of ["status", "health"]) {
      await apiRequest(operation);
      expect(fetchMock).toHaveBeenLastCalledWith(
        `${base}/api/${operation}`,
        expect.objectContaining({ method: "GET" }),
      );
    }
  });
});
