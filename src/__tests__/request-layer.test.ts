import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
const resolveOperation = vi.fn();
const resolveApiRoute = vi.fn();
const isFailoverStatus = vi.fn(() => false);

vi.mock("../lib/workerBase", () => ({ resolveApiRoute }));
vi.mock("../lib/apis/registry", () => ({ resolveOperation, isFailoverStatus }));

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
    blob: async () => new Blob([JSON.stringify(body)]),
  } as unknown as Response;
}

describe("request-layer dedupe (D4)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    fetchMock.mockReset();
    resolveOperation.mockReset();
    resolveApiRoute.mockReset();
    isFailoverStatus.mockReset();
    isFailoverStatus.mockReturnValue(false);
    resolveOperation.mockReturnValue([{ url: "https://example.test/api", method: "POST" }]);
  });

  it("aborts only the waiting caller for a shared deduped request", async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValue(pending.promise);

    const mod = await import("../lib/sync-engine/request-layer");
    mod.resetActiveSignal();

    const callerA = new AbortController();
    const callerB = new AbortController();

    const pA = mod.request("attendance", { a: 1 }, { auth: "none", dedupeKey: "same", signal: callerA.signal });
    const pB = mod.request("attendance", { a: 1 }, { auth: "none", dedupeKey: "same", signal: callerB.signal });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    callerB.abort(new DOMException("caller B cancelled", "AbortError"));

    await expect(pB).rejects.toMatchObject({ name: "AbortError", message: "caller B cancelled" });

    pending.resolve(jsonResponse({ ok: true, value: 42 }));
    await expect(pA).resolves.toEqual({ ok: true, value: 42 });

    // Shared underlying request was not globally aborted by caller B.
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.signal?.aborted).toBe(false);
  });

  it("does not let a first-caller abort cancel other deduped waiters", async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValue(pending.promise);

    const mod = await import("../lib/sync-engine/request-layer");
    mod.resetActiveSignal();

    const callerA = new AbortController();
    const callerB = new AbortController();

    const pA = mod.request("attendance", { a: 1 }, { auth: "none", dedupeKey: "same", signal: callerA.signal });
    const pB = mod.request("attendance", { a: 1 }, { auth: "none", dedupeKey: "same", signal: callerB.signal });

    callerA.abort(new DOMException("caller A cancelled", "AbortError"));
    await expect(pA).rejects.toMatchObject({ name: "AbortError", message: "caller A cancelled" });

    pending.resolve(jsonResponse({ ok: true, value: 7 }));
    await expect(pB).resolves.toEqual({ ok: true, value: 7 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
