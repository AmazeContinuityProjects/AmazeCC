"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PRIMARY_API_URL } from "./fetch-utils";
import type { Checks, ServiceState } from "./serviceStatus";
import { askServerAboutVtop, pingVtopFromDevice } from "./vtopHealth";
import { WORKER_BASE } from "./workerBase";

const RECHECK_MS = 60_000;
const SLOW_MS = 4_000;

const FIRST: Checks = { online: true, api: "checking", vtopHere: null, vtopServer: null, campus: "checking" };

async function ask(url: string): Promise<ServiceState> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  const start = performance.now();
  try {
    const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    if (!res.ok) return "down";
    return performance.now() - start > SLOW_MS ? "slow" : "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

/** Checks every service now, each minute while the page is on screen, and on return. */
export function useServiceChecks() {
  const [checks, setChecks] = useState<Checks>(FIRST);
  const [busy, setBusy] = useState(true);
  const [at, setAt] = useState<Date | null>(null);
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const found = (more: Partial<Checks>) => setChecks((c) => ({ ...c, online: navigator.onLine, ...more }));
    // Each row fills in as its answer arrives; VTOP can take a while when it hangs.
    await Promise.all([
      ask(`${PRIMARY_API_URL}/api/status`).then((api) => found({ api })),
      ask(`${WORKER_BASE}/unmessify/VITC-M-V.json`).then((campus) => found({ campus })),
      Promise.all([pingVtopFromDevice(6000), askServerAboutVtop(18_000)]).then(([vtopHere, vtopServer]) =>
        found({ vtopHere, vtopServer }),
      ),
    ]);
    setAt(new Date());
    setBusy(false);
    running.current = false;
  }, []);

  useEffect(() => {
    void run();
    const again = () => {
      if (document.visibilityState === "visible") void run();
    };
    const offline = () => setChecks((c) => ({ ...c, online: false }));
    const timer = setInterval(again, RECHECK_MS);
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
    window.addEventListener("offline", offline);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("online", again);
      window.removeEventListener("offline", offline);
    };
  }, [run]);

  return { checks, busy, at, run };
}
