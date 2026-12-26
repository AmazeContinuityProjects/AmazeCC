"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PRIMARY_API_URL } from "@/lib/fetch-utils";
import { pingVtopDirectly, VTOP_PORTAL_URL } from "@/lib/vtopHealth";
import { getAssetPath } from "@/lib/utils";

type State = "checking" | "up" | "slow" | "down";
interface Check {
  state: State;
  ms?: number;
}

const WORD: Record<State, string> = { checking: "Checking", up: "Working", slow: "Slow", down: "Not responding" };
const BADGE: Record<State, string> = {
  checking: "bg-surface-secondary text-text-muted",
  up: "bg-success-surface text-success-foreground",
  slow: "bg-warning-surface text-warning-foreground",
  down: "bg-danger-surface text-danger-foreground",
};

async function timed(run: () => Promise<boolean>): Promise<Check> {
  const t = performance.now();
  try {
    const ok = await run();
    const ms = Math.round(performance.now() - t);
    return { state: !ok ? "down" : ms > 3000 ? "slow" : "up", ms };
  } catch {
    return { state: "down" };
  }
}

async function pingApi(): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${PRIMARY_API_URL}/api/status`, { cache: "no-store", signal: ctrl.signal });
    return res.ok;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Public status page (backlog #57): checks run live from the visitor's own
 * device, so "VTOP is down" and "my Wi-Fi is down" read differently.
 */
export default function StatusView() {
  const [api, setApi] = useState<Check>({ state: "checking" });
  const [vtop, setVtop] = useState<Check>({ state: "checking" });
  const [online, setOnline] = useState(true);
  const [at, setAt] = useState<Date | null>(null);

  const run = useCallback(async () => {
    setApi({ state: "checking" });
    setVtop({ state: "checking" });
    setOnline(navigator.onLine);
    const [a, v] = await Promise.all([timed(pingApi), timed(() => pingVtopDirectly(6000))]);
    setApi(a);
    setVtop(v);
    setAt(new Date());
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const rows: { name: string; what: string; check: Check }[] = [
    { name: "Your connection", what: "This device can reach the internet", check: { state: online ? "up" : "down" } },
    { name: "AmazeCC server", what: "Signs you in and syncs your data", check: api },
    { name: "VTOP", what: VTOP_PORTAL_URL.replace("https://", ""), check: vtop },
  ];
  const summary = !online
    ? "You're offline. Connect to the internet and check again."
    : api.state === "down"
      ? "The AmazeCC server isn't responding. Your saved data still opens; syncing waits."
      : vtop.state === "down"
        ? "VTOP isn't responding, so nothing can sync right now. AmazeCC is fine."
        : api.state === "checking" || vtop.state === "checking"
          ? "Checking…"
          : "Everything is working.";

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-text-primary">
      <div className="mx-auto max-w-lg space-y-5">
        <a
          href={getAssetPath("/")}
          className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted underline underline-offset-4"
        >
          Back to AmazeCC
        </a>
        <h1 className="font-display text-3xl font-bold uppercase">Status</h1>
        <p role="status" className="text-base font-semibold">
          {summary}
        </p>
        <ul className="divide-y-2 divide-border-muted rounded-[14px] border-2 border-border-ink bg-surface shadow-brutal-md">
          {rows.map(({ name, what, check }) => (
            <li key={name} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="block font-mono text-xs text-text-muted">{what}</span>
              </span>
              {check.ms != null && check.state !== "down" ? (
                <span className="font-mono text-xs text-text-muted tabular-nums">{check.ms} ms</span>
              ) : null}
              <span
                className={`rounded-[6px] border-2 border-border-ink px-1.5 font-mono text-xs font-bold uppercase tracking-[0.06em] ${BADGE[check.state]}`}
              >
                {WORD[check.state]}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-xs text-text-muted">
            {at
              ? `Checked at ${at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
              : ""}
          </span>
          <button
            type="button"
            onClick={() => void run()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-4 font-mono text-sm font-bold uppercase tracking-[0.06em] text-primary-foreground shadow-brutal-sm brutal-press"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Check again
          </button>
        </div>
        <p className="text-sm text-text-muted">
          These checks run from your device. If VTOP works in your browser but not here, report it from the app&apos;s
          bug button.
        </p>
      </div>
    </main>
  );
}
