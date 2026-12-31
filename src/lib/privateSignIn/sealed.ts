/**
 * Encrypted connections from this browser straight to VIT.
 *
 * Browsers can't open a plain connection to another site, so the bytes travel
 * through an AmazeCC relay. They are already encrypted when they leave here,
 * and `libcurl.wasm` checks VIT's certificate itself, so the relay can't read
 * them or stand in for VIT. How it is built: `tools/private-signin`.
 */
import { listMounts } from "../apis/registry";
import { getAssetPath } from "../utils";
import { PrivateSignInError } from "./guard";

const ENGINE = "/private-signin/libcurl.mjs";
const ENGINE_WASM = "/private-signin/libcurl.wasm";
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 6;

export type VitSite = "vtopcc.vit.ac.in" | "eventhubcc.vit.ac.in" | "lms.vit.ac.in";

interface EngineResponse extends Response {
  raw_headers: [string, string][];
}
interface EngineSession {
  fetch(url: string, init: RequestInit): Promise<EngineResponse>;
  close(): void;
}
export interface Engine {
  load_wasm(url: string): Promise<void> | undefined;
  set_websocket(url: string): void;
  transport: string;
  HTTPSession: new () => EngineSession;
}

export interface SealedPage {
  status: number;
  url: string;
  text: string;
}

export const CANT_CONNECT_MESSAGE =
  "Private sign-in couldn't connect, so your password was not sent. Try again, or turn off Private sign-in to sign in the usual way.";

let engine: Promise<Engine> | null = null;

/** Download the encryption code. Safe to call early, so signing in is quicker. */
export function loadEngine(): Promise<Engine> {
  engine ??= (async () => {
    const { libcurl } = (await import(/* webpackIgnore: true */ getAssetPath(ENGINE))) as { libcurl: Engine };
    await libcurl.load_wasm(getAssetPath(ENGINE_WASM));
    libcurl.transport = "wsproxy";
    return libcurl;
  })();
  engine.catch(() => {
    engine = null;
  });
  return engine;
}

let relay: Promise<string> | null = null;

/** The first of our servers, in the student's order, that offers the relay. */
async function findRelay(): Promise<string> {
  relay ??= (async () => {
    for (const { lib, baseUrl } of listMounts()) {
      if (lib === "unicc" || lib === "cache-public") continue;
      try {
        const res = await fetch(`${baseUrl}/api/relay`, { cache: "no-store", signal: AbortSignal.timeout(6_000) });
        if (res.ok && (await res.json())?.enabled === true) return `${baseUrl.replace(/^http/, "ws")}/api/relay/`;
      } catch {
        /* try the next server */
      }
    }
    throw new PrivateSignInError(CANT_CONNECT_MESSAGE);
  })();
  relay.catch(() => {
    relay = null;
  });
  return relay;
}

/** Tests only. */
export function resetSealedForTests(fake?: Engine): void {
  engine = fake ? Promise.resolve(fake) : null;
  relay = null;
}

/** One visit to one VIT site, with its own cookies. Close it when done. */
export class SealedVisit {
  readonly cookies = new Map<string, string>();
  private constructor(
    private readonly site: VitSite,
    private readonly session: EngineSession,
  ) {}

  static async open(site: VitSite, cookies: Iterable<readonly [string, string]> = []): Promise<SealedVisit> {
    const [libcurl, relayUrl] = await Promise.all([loadEngine(), findRelay()]).catch((cause: unknown) => {
      throw cause instanceof PrivateSignInError ? cause : new PrivateSignInError(CANT_CONNECT_MESSAGE);
    });
    libcurl.set_websocket(relayUrl);
    const visit = new SealedVisit(site, new libcurl.HTTPSession());
    for (const [name, value] of cookies) visit.cookies.set(name, value);
    return visit;
  }

  close(): void {
    this.session.close();
  }

  cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  /** Open a page, or submit a form to it, following redirects within the same site. */
  async go(path: string, form?: Record<string, string>): Promise<SealedPage> {
    let url = this.resolve(path);
    let res = await this.send(url, form);
    for (let i = 0; i < MAX_REDIRECTS; i++) {
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!location) break;
      url = this.resolve(location, url);
      res = await this.send(url);
    }
    return { status: res.status, url: url.href, text: await res.text() };
  }

  private resolve(path: string, base?: URL): URL {
    const url = new URL(path, base ?? `https://${this.site}/`);
    if (url.hostname === this.site) url.protocol = "https:";
    if (url.origin !== `https://${this.site}`) throw new PrivateSignInError(CANT_CONNECT_MESSAGE);
    return url;
  }

  private async send(url: URL, form?: Record<string, string>): Promise<EngineResponse> {
    let res: EngineResponse;
    try {
      res = await this.session.fetch(url.href, {
        method: form ? "POST" : "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          "User-Agent": navigator.userAgent,
          ...(this.cookies.size ? { Cookie: this.cookieHeader() } : {}),
          ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        },
        body: form ? new URLSearchParams(form).toString() : undefined,
      });
    } catch {
      relay = null; // The server may have gone away: look again next time.
      throw new PrivateSignInError(CANT_CONNECT_MESSAGE);
    }
    for (const [name, value] of res.raw_headers) {
      if (name.toLowerCase() !== "set-cookie") continue;
      const pair = value.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1));
    }
    return res;
  }
}
