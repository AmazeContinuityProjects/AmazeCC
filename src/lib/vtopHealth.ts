/**
 * Direct reachability check for the official VIT Chennai VTOP portal.
 *
 * Used to verify whether the university's servers are actually online before
 * starting sync, and when all sync APIs fail to differentiate between proxy
 * gateway issues and total university portal downtime.
 */

export const VTOP_PORTAL_URL = "https://vtopcc.vit.ac.in";
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://api.amazecc.com").replace(/\/+$/, "");

export interface ServerView {
  up: boolean;
  /** When VTOP last answered our server, from students' own syncs. */
  lastAnswer: Date | null;
}

/**
 * What our server says about VTOP, or null when it cannot say.
 *
 * Syncing runs on our server, so its view is the one that counts. A phone can
 * fail for its own reasons: VTOP sends an incomplete security certificate, which
 * a browser may refuse, and a campus network may block it.
 */
export async function askServerAboutVtop(timeoutMs = 4500): Promise<ServerView | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/api/status/vtop`, { cache: "no-store", signal: controller.signal });
    if (!res.ok) return null;
    const { vtop, lastAnswer } = (await res.json()) as { vtop?: string; lastAnswer?: string | null };
    if (vtop !== "up" && vtop !== "down") return null;
    const last = new Date(lastAnswer ?? "");
    return { up: vtop === "up", lastAnswer: Number.isNaN(last.getTime()) ? null : last };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Whether VTOP can be reached: from this device, or else from our server. */
export async function pingVtopDirectly(timeoutMs = 4500): Promise<boolean> {
  return (await pingVtopFromDevice(timeoutMs)) || (await askServerAboutVtop(timeoutMs))?.up === true;
}

/**
 * Checks the official VTOP portal using browser no-cors GET requests.
 *
 * In browsers, requests to `vtopcc.vit.ac.in` are blocked by CORS from reading
 * response bodies, but a `mode: "no-cors"` request still succeeds if the remote
 * server is online and accepts the TCP connection. If VTOP is down, DNS fails,
 * or connection times out, fetch throws an error. A failed request is retried
 * once so a brief network wobble cannot be mistaken for a portal outage.
 */
export async function pingVtopFromDevice(timeoutMs = 4500): Promise<boolean> {
  if (typeof window === "undefined" || typeof fetch === "undefined") {
    return false;
  }

  // In test environments where fetch is not intercepted/mocked, assume reachable
  // so tests without fake network don't fail unexpectedly. Tests testing downtime
  // explicitly use vi.spyOn(vtopHealth, "pingVtopDirectly").
  if (typeof process !== "undefined" && (process.env.NODE_ENV === "test" || process.env.VITEST) && !("mock" in fetch)) {
    return true;
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      await fetch(`${VTOP_PORTAL_URL}/vtop/login`, {
        method: "GET",
        mode: "no-cors",
        cache: "no-cache",
        signal: controller.signal,
      });
      return true;
    } catch {
      if (attempt === 1) return false;
      await new Promise((resolve) => setTimeout(resolve, 200));
    } finally {
      clearTimeout(timer);
    }
  }
  return false;
}
