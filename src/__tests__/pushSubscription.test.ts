import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("../lib/sync-engine/request-layer", () => ({ apiRequest }));
vi.mock("../lib/reminderCrypto", () => ({
  reminderKey: async () => ({}),
  encryptReminder: async () => "QUJD",
}));

import { cleanKey, forgetReminders, keyBytes, serverPushKey, subscribeWithKey } from "../lib/pushSubscription";
import { sendServerTest, uploadReminders } from "../lib/reminders";

const SERVER = "BPWVsRBG";
const OLD = "BAAAAAAA";

/** A browser that remembers which key it subscribed with. */
function browser(initial: string | null) {
  let current: any = null;
  const make = (bytes: Uint8Array, id: string) => ({
    options: { applicationServerKey: bytes.buffer },
    unsubscribe: vi.fn(async () => ((current = null), true)),
    toJSON: () => ({ endpoint: `https://fcm.googleapis.com/${id}`, keys: { auth: "au", p256dh: "BP" } }),
  });
  if (initial) current = make(keyBytes(initial), "old");
  const pushManager = {
    getSubscription: async () => current,
    subscribe: vi.fn(async (o: any) => (current = make(o.applicationServerKey, "new"))),
  };
  return { pushManager } as unknown as ServiceWorkerRegistration & { pushManager: typeof pushManager };
}
const inBrowser = (reg: unknown) =>
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => reg },
  });
const soon = [{ at: new Date(), title: "t", body: "b", url: "/", tag: "x" }];

beforeEach(() => apiRequest.mockReset());
afterEach(() => {
  delete (navigator as any).serviceWorker;
});

describe("push key", () => {
  it("comes from the server, and is null when reminders are off there", async () => {
    apiRequest.mockResolvedValueOnce({ publicKey: SERVER });
    expect(await serverPushKey()).toBe(SERVER);
    apiRequest.mockRejectedValueOnce(Object.assign(new Error("not_found"), { status: 404 }));
    expect(await serverPushKey()).toBeNull();
    apiRequest.mockRejectedValueOnce(new Error("offline"));
    await expect(serverPushKey()).rejects.toThrow("offline");
  });

  it("keeps a sign-up that fits and replaces one that does not", async () => {
    const good = browser(SERVER);
    await subscribeWithKey(good, SERVER);
    expect(good.pushManager.subscribe).not.toHaveBeenCalled();
    const stale = browser(OLD);
    await subscribeWithKey(stale, SERVER);
    expect(stale.pushManager.subscribe).toHaveBeenCalledOnce();
  });
});

describe("uploadReminders", () => {
  it("signs an old phone up again before sending", async () => {
    inBrowser(browser(OLD));
    apiRequest.mockResolvedValueOnce({ publicKey: SERVER }).mockResolvedValueOnce({ success: true });
    expect(await uploadReminders(soon)).toBe("sent");
    expect(apiRequest.mock.calls[1][1].body).toMatchObject({
      endpoint: "https://fcm.googleapis.com/new",
      p256dh: "BP",
      auth: "au",
      reminders: [{ c: "QUJD" }],
    });
  });

  it("never signs up a phone whose owner turned notifications off", async () => {
    const reg = browser(null);
    inBrowser(reg);
    expect(await uploadReminders(soon)).toBe("no-subscription");
    expect(reg.pushManager.subscribe).not.toHaveBeenCalled();
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it("leaves the sign-up alone while the server does not send reminders", async () => {
    const reg = browser(OLD);
    inBrowser(reg);
    apiRequest.mockRejectedValueOnce(Object.assign(new Error("Not Found"), { status: 404 }));
    expect(await uploadReminders(soon)).toBe("unsupported");
    expect(reg.pushManager.subscribe).not.toHaveBeenCalled();
  });
});

it("a real test goes through the server, and says when the server does not send", async () => {
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: browser(SERVER) } });
  apiRequest.mockResolvedValueOnce({ publicKey: SERVER }).mockResolvedValueOnce({ success: true });
  expect(await sendServerTest()).toBe("sent");
  expect(apiRequest.mock.calls[1]).toEqual([
    "notifications/reminders/test",
    { method: "POST", body: { endpoint: "https://fcm.googleapis.com/old", p256dh: "BP", auth: "au", c: "QUJD" } },
  ]);
  apiRequest.mockRejectedValueOnce(Object.assign(new Error("x"), { status: 404 }));
  expect(await sendServerTest()).toBe("unsupported");
});

it("a student's own key must be a real one, and stops our uploads", async () => {
  const own = "BPWVsRBGW3upzaJFeMS2vd-U8YheUIu7_d1h4zQKqPv7KH-s27CnpGlZHKnjy0aVqTQmQUjCMIk3LITlQsBZuy8";
  expect(cleanKey(` ${own}= `)).toBe(own);
  expect(cleanKey("hello")).toBeNull();
  expect(cleanKey("")).toBeNull();
  expect(await uploadReminders(soon, false, own)).toBe("unsupported");
  expect(apiRequest).not.toHaveBeenCalled();
});

it("turning notifications off sends an empty list", async () => {
  await forgetReminders((await browser(SERVER).pushManager.getSubscription())!);
  expect(apiRequest.mock.calls[0][1].body.reminders).toEqual([]);
});
