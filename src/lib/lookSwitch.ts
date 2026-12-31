/**
 * "Try the new look": both versions live on this address, and a Worker
 * (workers/look) picks one by cookie. The same file is in both versions.
 */
export type Look = "new" | "normal";

const COOKIE = "amazecc_look";
const WAIT_MS = 45_000;

/** Null when the switch is not running: not deployed, over, or offline. */
export async function lookStatus(): Promise<{ until: Date } | null> {
  try {
    const res = await fetch("/__look", { cache: "no-store" });
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return null;
    const data = await res.json();
    const until = new Date(data?.until);
    return data?.available === true && !Number.isNaN(until.getTime()) ? { until } : null;
  } catch {
    return null;
  }
}

export function setLookCookie(look: Look, until?: Date): void {
  const secure = location.protocol === "https:" ? "; secure" : "";
  const end = look === "new" && until ? `; expires=${until.toUTCString()}` : "; max-age=0";
  document.cookie = `${COOKIE}=${look}; path=/; samesite=lax${secure}${end}`;
}

/** Resolves once the other version's offline worker is in charge. */
async function swapOfflineWorker(): Promise<void> {
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (!reg?.active) return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), WAIT_MS);
    const done = (err?: Error) => {
      clearTimeout(timer);
      if (err) reject(err);
      else resolve();
    };
    const follow = (worker: ServiceWorker | null) => {
      if (!worker) return false;
      const check = () => {
        if (worker.state === "activated") done();
        if (worker.state === "redundant") done(new Error("install failed"));
      };
      worker.addEventListener("statechange", check);
      check();
      return true;
    };
    reg.addEventListener("updatefound", () => follow(reg.installing), { once: true });
    reg
      .update()
      .then(() => {
        // Same file as before: the server did not switch.
        if (!follow(reg.installing ?? reg.waiting)) setTimeout(() => done(new Error("no change")), 3000);
      })
      .catch(done);
  });
}

/**
 * Switches and reloads. The offline copy is replaced first: until then the old
 * one would keep answering. If that fails, nothing changes and this throws.
 */
export async function switchLook(
  look: Look,
  until?: Date,
  // A full reload, not a soft navigation: the cookie switch only takes effect
  // when the document is re-fetched, and the new offline worker must be in
  // charge before that fetch.
  reload: () => void = () => location.reload(),
): Promise<void> {
  setLookCookie(look, until);
  try {
    await swapOfflineWorker();
  } catch (err) {
    setLookCookie(look === "new" ? "normal" : "new", until);
    throw err;
  }
  // The browser may still hold the other look's front page: replace that copy too.
  await fetch("/", { cache: "reload", signal: AbortSignal.timeout(10_000) })
    .then((res) => res.text())
    .catch(() => {});
  reload();
}
