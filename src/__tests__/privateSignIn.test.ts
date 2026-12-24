import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepPasswordHere, PrivateSignInError } from "../lib/privateSignIn/guard";
import {
  clearStorageKeepingPrivateSignIn,
  isPrivateSignIn,
  isPrivateSignInOffered,
  setPrivateSignIn,
} from "../lib/privateSignIn/preference";
import { readCaptcha } from "../lib/privateSignIn/captcha";
import weights from "../lib/privateSignIn/captchaWeights.json";
import { CANT_CONNECT_MESSAGE, resetSealedForTests, SealedVisit, type Engine } from "../lib/privateSignIn/sealed";
import {
  fetchLinkedAccounts,
  parseLinkedAccounts,
  signInToEventHub,
  signInToMoodle,
  signInToVtop,
} from "../lib/privateSignIn";
import { credentialManager } from "../lib/sync-engine/credential-manager";
import { apiRequest, request } from "../lib/sync-engine/request-layer";
import { classifyAuthFailure, isAuthFailMessage } from "../lib/sync-engine/errors";
import { clearAllData } from "../lib/storage";
import { createLocalBackup } from "../lib/localBackup";
import { memoryScanStore } from "../lib/scanner/store";

vi.mock("../lib/privateSignIn/captcha", async (original) => ({
  ...(await original<typeof import("../lib/privateSignIn/captcha")>()),
  solveCaptcha: async () => "ABC234",
}));

// jsdom hands vitest an opaque origin, so `localStorage` is absent here.
const saved = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    get length() {
      return saved.size;
    },
    key: (i: number) => [...saved.keys()][i] ?? null,
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, String(v)),
    removeItem: (k: string) => void saved.delete(k),
    clear: () => saved.clear(),
  },
});

const PASSWORD = "s3cret-pass";
const CAPTCHA = '<div id="captchaBlock"><img src="data:image/jpeg;base64,xx"></div>';

interface Reply {
  status?: number;
  text?: string;
  headers?: [string, string][];
}
interface Sent {
  url: string;
  form: Record<string, string> | null;
  cookie: string;
}
let sent: Sent[];
let relayUrl: string;
let serverCalls: { url: string; body: string }[];

/** Stands in for the encryption engine; `answer` plays VIT. */
function fakeVit(answer: (request: Sent) => Reply): void {
  resetSealedForTests({
    transport: "wsproxy",
    load_wasm: async () => {},
    set_websocket: (url) => (relayUrl = url),
    HTTPSession: class {
      async fetch(url: string, init: RequestInit) {
        const form = init.body ? Object.fromEntries(new URLSearchParams(init.body as string)) : null;
        const request = { url, form, cookie: (init.headers as Record<string, string>).Cookie ?? "" };
        sent.push(request);
        const { status = 200, text = "", headers = [] } = answer(request);
        return { status, headers: new Headers(headers), raw_headers: headers, text: async () => text } as never;
      }
      close() {}
    },
  } as Engine);
}

const everythingServersSaw = () => JSON.stringify(serverCalls);

beforeEach(() => {
  localStorage.clear();
  setPrivateSignIn(true);
  sent = [];
  serverCalls = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    serverCalls.push({ url, body: String(init?.body ?? "") });
    return new Response(JSON.stringify(url.endsWith("/api/relay") ? { enabled: true } : { success: true }));
  });
});
afterEach(() => {
  setPrivateSignIn(false);
  resetSealedForTests();
  vi.unstubAllGlobals();
});

describe("the password guard", () => {
  it.each(["login", "events/login", "cabshare/auth", "lms-data", "vitol-data", "admin/auth", "anything-new"])(
    "stops %s from sending a password",
    async (path) => {
      for (const body of [
        { username: "U", password: PASSWORD },
        { username: "U", pass: PASSWORD },
      ]) {
        await expect(request(path, body, { auth: "none" })).rejects.toBeInstanceOf(PrivateSignInError);
        await expect(apiRequest(path, { method: "POST", body })).rejects.toBeInstanceOf(PrivateSignInError);
        await expect(apiRequest(`https://elsewhere.example/${path}`, { method: "POST", body })).rejects.toBeInstanceOf(
          PrivateSignInError,
        );
      }
      expect(serverCalls).toEqual([]);
    },
  );

  it("catches passwords in forms and JSON text too", () => {
    const form = new FormData();
    form.set("Password", PASSWORD);
    for (const body of [form, `username=U&password=${PASSWORD}`, JSON.stringify({ pwd: PASSWORD })]) {
      expect(() => keepPasswordHere("x", body)).toThrow(PrivateSignInError);
    }
  });

  it("drops the password when a session does the job", async () => {
    await apiRequest("events/preview", {
      method: "POST",
      body: { username: "U", password: PASSWORD, eid: "7", jsessionid: "s1" },
    });
    expect(JSON.parse(serverCalls[0].body)).toEqual({ eid: "7", jsessionid: "s1" });
  });

  it("asks the server to skip VTOP's credentials page", () => {
    expect(keepPasswordHere("whoami", {})).toEqual({ skipCredentials: true });
  });

  it("leaves other requests alone, and everything when it is off", () => {
    const ride = { passengers: 3 };
    expect(keepPasswordHere("cabshare", ride)).toBe(ride);
    setPrivateSignIn(false);
    const login = { username: "U", password: PASSWORD };
    expect(keepPasswordHere("login", login)).toBe(login);
    expect(keepPasswordHere("whoami", {})).toEqual({});
  });
});

describe("the choice", () => {
  it("survives signing out and clearing data, so it never switches off by itself", () => {
    clearStorageKeepingPrivateSignIn();
    expect(isPrivateSignIn()).toBe(true);
    clearAllData();
    expect(localStorage.getItem("amazecc_private_signin")).toBe("on");
  });

  it("is hidden until a build offers it, but can always be turned off once on", () => {
    expect(isPrivateSignInOffered()).toBe(true);
    setPrivateSignIn(false);
    expect(isPrivateSignInOffered()).toBe(false);
  });
});

describe("signing in to VTOP privately", () => {
  const vtop =
    (afterLogin: string[]) =>
    ({ url, form }: Sent): Reply => {
      if (form?.password) return { text: afterLogin.shift() ?? "" };
      if (form?.flag) return { status: 302, headers: [["location", "/vtop/login"]] };
      if (url.endsWith("/setup"))
        return {
          text: '<form id="stdForm"><input name="_csrf" value="c1"></form>',
          headers: [["Set-Cookie", "JSESSIONID=abc; Path=/; HttpOnly"]],
        };
      return { text: CAPTCHA };
    };
  const HOME = '<input name="authorizedidx"><input id="authorizedID" value="24BCE0001"><input name="_csrf" value="c2">';

  it("returns the session, and no server sees the password", async () => {
    fakeVit(vtop([HOME]));
    expect(await signInToVtop("24bce0001", PASSWORD)).toEqual({
      success: true,
      cookies: "JSESSIONID=abc",
      csrf: "c2",
      authorizedID: "24BCE0001",
    });
    expect(sent.at(-1)!.form).toEqual({
      _csrf: "c1",
      username: "24bce0001",
      password: PASSWORD,
      captchaStr: "ABC234",
    });
    expect(sent.every((r) => r.url.startsWith("https://vtopcc.vit.ac.in/"))).toBe(true);
    expect(everythingServersSaw()).not.toContain(PASSWORD);
    expect(relayUrl).toMatch(/^wss:\/\/.+\/api\/relay\/$/);
  });

  it("tries again when the captcha was misread, up to three times", async () => {
    fakeVit(vtop([`Invalid Captcha ${CAPTCHA}`, HOME]));
    expect((await signInToVtop("U", PASSWORD)).success).toBe(true);
    fakeVit(vtop(Array(9).fill(`Invalid Captcha ${CAPTCHA}`)));
    sent = [];
    expect((await signInToVtop("U", PASSWORD)).message).toBe("Invalid Captcha");
    expect(sent.filter((r) => r.form?.password)).toHaveLength(3);
  });

  it("tries a refused password only once, so VTOP doesn't lock the account", async () => {
    fakeVit(vtop(["Invalid LoginId/Password", HOME]));
    expect((await signInToVtop("U", PASSWORD)).message).toBe("Invalid Username / Password");
    expect(sent.filter((r) => r.form?.password)).toHaveLength(1);
  });

  it("never follows a redirect to another site", async () => {
    fakeVit(() => ({ status: 302, headers: [["location", "https://evil.example/"]] }));
    await expect(signInToVtop("U", PASSWORD)).rejects.toBeInstanceOf(PrivateSignInError);
    expect(sent).toHaveLength(1);
  });

  it("says so when no server offers the relay, and never falls back to sending the password", async () => {
    fakeVit(vtop([HOME]));
    const plain = vi.fn(async () => new Response("{}", { status: 404 }));
    vi.stubGlobal("fetch", plain);
    await expect(signInToVtop("U", PASSWORD)).rejects.toThrow(CANT_CONNECT_MESSAGE);
    expect(sent).toEqual([]);
    expect(JSON.stringify(plain.mock.calls)).not.toContain(PASSWORD);
    // Or the app would blame the student's password.
    expect(isAuthFailMessage(CANT_CONNECT_MESSAGE)).toBe(false);
    expect(classifyAuthFailure(CANT_CONNECT_MESSAGE)).toBeNull();
  });
});

describe("the app's own sign-in", () => {
  const ids = { VtopUsername: "24BCE0001", VtopPassword: PASSWORD, MoodleUsername: "M", MoodlePassword: PASSWORD };

  it("goes through the sealed connection, for VTOP and Event Hub", async () => {
    fakeVit(({ url, form }) => {
      const headers: [string, string][] = [["set-cookie", "JSESSIONID=j1"]];
      if (url.includes("eventhub")) return { headers, text: "<h1>Dashboard</h1>" };
      if (form?.password) return { text: '<input name="authorizedidx"><input name="_csrf" value="c2">' };
      return { headers, text: `<form id="stdForm"><input name="_csrf" value="c1"></form>${CAPTCHA}` };
    });
    const creds = await credentialManager.loginVtop(ids, { forceNew: true });
    expect(creds).toMatchObject({ cookies: "JSESSIONID=j1", csrf: "c2", authorizedID: "24BCE0001" });
    expect(await credentialManager.loginEventHub(ids, { forceNew: true })).toBe("j1");
    expect(everythingServersSaw()).not.toContain(PASSWORD);
    expect(serverCalls.some((c) => /\/api\/(login|events\/login)$/.test(c.url))).toBe(false);
  });

  it("doesn't count a failed connection as a refused password", async () => {
    credentialManager.clearCache();
    fakeVit(() => {
      throw new Error("relay closed");
    });
    for (let i = 0; i < 2; i++) {
      await expect(credentialManager.loginVtop(ids, { forceNew: true })).rejects.toThrow(CANT_CONNECT_MESSAGE);
    }
  });
});

describe("other sites", () => {
  it("signs in to Event Hub, and notices a refusal despite the cookie", async () => {
    const headers: [string, string][] = [
      ["set-cookie", "JSESSIONID=e1; Path=/"],
      ["set-cookie", "cookiesession1=c9;Expires=x"],
    ];
    fakeVit(() => ({ headers, text: "<h1>Dashboard</h1>" }));
    expect(await signInToEventHub("U", PASSWORD)).toEqual({ success: true, jsessionid: "e1; cookiesession1=c9" });
    fakeVit(() => ({ headers, text: '<form action="/EventHub/mainDashboard">' }));
    expect((await signInToEventHub("U", PASSWORD)).success).toBe(false);
  });

  it("signs in to Moodle and returns only its session", async () => {
    const moodle =
      (home: string) =>
      ({ form, url }: Sent): Reply =>
        form
          ? {
              status: 303,
              headers: [
                ["location", "https://lms.vit.ac.in/my/"],
                ["set-cookie", "MoodleSession=m2; path=/"],
              ],
            }
          : url.endsWith("/my/")
            ? { text: home }
            : { text: '<input name="logintoken" value="t1">', headers: [["set-cookie", "MoodleSession=m1"]] };
    fakeVit(moodle('{"sesskey":"k"}'));
    expect(await signInToMoodle("U", PASSWORD)).toBe("MoodleSession=m2");
    expect(sent.find((r) => r.form)!.form).toEqual({ logintoken: "t1", username: "U", password: PASSWORD });
    fakeVit(moodle('{"sesskey":"k"}<input name="logintoken" value="t2">'));
    expect(await signInToMoodle("U", PASSWORD)).toBeNull();
  });
});

describe("linked accounts", () => {
  const PAGE = `<table class="customTable"><tr class="tableHeader"><td>Account</td></tr>
    <tr class="tableContent"><td> Wi-Fi </td><td>24BCE0001</td><td>def-pass</td><td><a href="http://wifi">x</a></td><td>-</td><td></td></tr>
    <tr class="tableContent"><td></td><td>x</td></tr></table>
    <table class="customTable"><tr class="tableHeader"><td>Name</td><td>Rank</td></tr><tr><td>VITEEE</td><td>42</td></tr></table>`;

  it("reads the same fields as the server does", () => {
    expect(parseLinkedAccounts(PAGE)).toEqual({
      credentials: [
        {
          account: "Wi-Fi",
          username: "24BCE0001",
          password: "def-pass",
          url: "http://wifi",
          venueDate: "-",
          seatLocation: "",
        },
      ],
      ranks: [{ name: "VITEEE", rank: "42" }],
    });
  });

  it("uses the current VTOP session, ignoring cookie settings the server leaves in", async () => {
    fakeVit(() => ({ text: PAGE }));
    const cookies = "JSESSIONID=abc; Path=/vtop; HttpOnly";
    const { credentials } = await fetchLinkedAccounts({ cookies, authorizedID: "24BCE0001", csrf: "c2" });
    expect(credentials).toHaveLength(1);
    expect(sent[0].cookie).toBe("JSESSIONID=abc");
    expect(sent[0].form).toMatchObject({ authorizedID: "24BCE0001", _csrf: "c2", verifyMenu: "true" });
    expect(everythingServersSaw()).not.toContain("def-pass");
  });

  it("stay out of backup files", async () => {
    localStorage.setItem(
      "cache_whoami",
      JSON.stringify({ name: "A", credentials: parseLinkedAccounts(PAGE).credentials }),
    );
    const backup = JSON.stringify(await createLocalBackup(localStorage, memoryScanStore()));
    expect(backup).toContain("cache_whoami");
    expect(backup).not.toContain("def-pass");
  });
});

describe("the captcha reader", () => {
  it("gives the API solver's answer", () => {
    const pixels = (seed: number) => {
      let s = seed;
      return Uint8Array.from({ length: 200 * 40 * 4 }, (_, i) =>
        i % 4 === 3 ? 255 : ((s = (s * 1103515245 + 12345) % 2147483648) >> 8) & 255,
      );
    };
    expect([readCaptcha(pixels(1), weights), readCaptcha(pixels(2), weights)]).toEqual(["MHHMQM", "MQMQQM"]);
  });
});

it("only uses a relay on our own servers", async () => {
  fakeVit(() => ({}));
  (await SealedVisit.open("vtopcc.vit.ac.in")).close();
  expect(relayUrl).not.toContain("unicc");
});
