export type MountHealth = {
  id: string;
  ok: boolean;
  status?: number;
  latencyMs?: number;
  checkedAt: number;
  error?: string;
};

const HEALTH_PATHS: Record<string, string[]> = {
  legacy: ["/api/health", "/"],
  hono: ["/api/health", "/api/status", "/"],
  cache: ["/", "/transport/buses"],
  unicc: ["/api/status", "/api/health", "/"],
};

let last: { mounts: Record<string, MountHealth>; vtop: { ok: boolean; checkedAt: number } } | null = null;
let inflight: Promise<typeof last> | null = null;

async function probeUrl(
  url: string,
  timeoutMs: number,
): Promise<{ ok: boolean; status?: number; latencyMs: number; error?: string }> {
  const start = Date.now();
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "GET", signal: controller.signal, cache: "no-store" });
    clearTimeout(t);
    return { ok: res.ok, status: res.status, latencyMs: Date.now() - start };
  } catch (e: unknown) {
    clearTimeout(t);
    // fetch aborts throw DOMException, not Error, so check both.
    const isAbort = (e instanceof Error || e instanceof DOMException) && e.name === "AbortError";
    const message = e instanceof Error || e instanceof DOMException ? e.message : undefined;
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: isAbort ? "timeout" : message || String(e),
    };
  }
}

export async function probeApiHealth(opts?: { timeoutMs?: number; force?: boolean }) {
  const timeoutMs = opts?.timeoutMs ?? 3500;
  if (
    !opts?.force &&
    last &&
    Date.now() - Math.min(...Object.values(last.mounts).map((m) => m.checkedAt), last.vtop.checkedAt) < 60_000
  )
    return last;
  if (inflight) return inflight;
  inflight = (async () => {
    const [{ listMounts }, { pingVtopDirectly }] = await Promise.all([
      import("./apis/registry"),
      import("./vtopHealth"),
    ]);
    const mounts = listMounts();
    const entries = await Promise.all(
      mounts.map(async (m) => {
        const paths = HEALTH_PATHS[m.id] || ["/api/health", "/"];
        let best: MountHealth = { id: m.id, ok: false, checkedAt: Date.now(), error: "no probe" };
        for (const p of paths) {
          const r = await probeUrl(`${m.baseUrl}${p}`, timeoutMs);
          best = {
            id: m.id,
            ok: r.ok || (r.status ? r.status < 500 : false),
            status: r.status,
            latencyMs: r.latencyMs,
            checkedAt: Date.now(),
            error: r.error,
          };
          if (best.ok) break;
        }
        return [m.id, best] as const;
      }),
    );
    const vtopOk = await pingVtopDirectly(timeoutMs);
    last = { mounts: Object.fromEntries(entries), vtop: { ok: vtopOk, checkedAt: Date.now() } };
    inflight = null;
    return last;
  })();
  return inflight;
}

export function getLastApiHealth() {
  return last;
}
