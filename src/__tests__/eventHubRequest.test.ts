/**
 * D10: EventHub session must be attached for GET/no-body calls too.
 * (Transport only sends body for POST/PATCH, so GET session goes in query.)
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequestMock = vi.fn();
vi.mock("../lib/sync-engine/request-layer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/sync-engine/request-layer")>();
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

vi.mock("../lib/sync-engine/credential-manager", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/sync-engine/credential-manager")>();
  return {
    ...actual,
    credentialManager: {
      ...actual.credentialManager,
      ensureEventHubSession: vi.fn(async () => "JSESSION-FRESH"),
      clearEventHub: vi.fn(),
    },
  };
});

const { eventHubRequest } = await import("../lib/sync-engine/index");

const IDS = { VtopUsername: "25BCE1234", VtopPassword: "secret" };
const sentOpts = () => apiRequestMock.mock.calls.at(-1)?.[1] as Record<string, unknown>;

beforeEach(() => {
  apiRequestMock.mockReset();
});

describe("eventHubRequest D10 (GET session attachment)", () => {
  it("attaches jsessionid as query for explicit GET with no body", async () => {
    apiRequestMock.mockResolvedValue({ status: "ok" });

    await eventHubRequest(IDS, "events/profile", {}, { method: "GET" });

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    const opts = sentOpts();
    expect(opts.method).toBe("GET");
    expect(opts.query).toMatchObject({ jsessionid: "JSESSION-FRESH" });
    expect(opts.body).toBeUndefined();
    expect(opts.auth).toBe("none");
  });

  it("defaults to GET when body is empty and attaches jsessionid as query", async () => {
    apiRequestMock.mockResolvedValue({ status: "ok" });

    await eventHubRequest(IDS, "events/profile");

    const opts = sentOpts();
    expect(opts.method).toBe("GET");
    expect(opts.query).toMatchObject({ jsessionid: "JSESSION-FRESH" });
    expect(opts.body).toBeUndefined();
  });

  it("keeps jsessionid in body for POST (no regression)", async () => {
    apiRequestMock.mockResolvedValue({ status: "success" });

    await eventHubRequest(IDS, "events/register", { eid: "E1" });

    const opts = sentOpts();
    expect(opts.method).toBe("POST");
    expect(opts.body).toMatchObject({ eid: "E1", jsessionid: "JSESSION-FRESH" });
    expect(opts.query).toBeUndefined();
  });
});
