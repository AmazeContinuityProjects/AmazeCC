"use client";

import { isGameOpenAtom } from "@/store/uiAtoms";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { CloudOff, Loader2, ServerCrash, X } from "lucide-react";
import { isOfflineAtom } from "@/store/uiAtoms";
import { getAssetPath } from "@/lib/utils";
import { checkVtopNow, getVtopState, subscribeVtopState, watchVtopState } from "@/lib/vtopStatus";

/**
 * One line at the top of the signed-in app when data cannot be refreshed:
 * the device is offline, or VTOP itself is not responding. Either way the app
 * keeps showing saved data, and the banner says so. Dismissible per problem.
 */
export default function ConnectionBanner({ enabled }: { enabled: boolean }) {
  const setGameOpen = useSetAtom(isGameOpenAtom);
  const isOffline = useAtomValue(isOfflineAtom);
  const vtop = useSyncExternalStore(subscribeVtopState, getVtopState, () => "unknown" as const);
  const [dismissed, setDismissed] = useState<"offline" | "vtop" | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    return watchVtopState();
  }, [enabled]);

  const problem = !enabled ? null : isOffline ? "offline" : vtop === "down" ? "vtop" : null;

  // A new or recurring problem shows again even if an earlier one was dismissed.
  useEffect(() => {
    if (problem === null) setDismissed(null);
  }, [problem]);

  if (!problem || dismissed === problem) return null;

  const offline = problem === "offline";
  return (
    <div
      role="status"
      className={`fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pointer-events-none`}
    >
      <div
        className={`pointer-events-auto flex w-full max-w-xl items-start gap-2.5 rounded-[12px] border-2 px-3 py-2.5 text-sm font-medium shadow-brutal-sm ${
          offline
            ? "border-border-ink bg-warning-surface text-warning-foreground"
            : "border-border-ink bg-danger-surface text-danger-foreground"
        }`}
      >
        {offline ? (
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <p className="min-w-0 flex-1 leading-snug">
          {offline ? (
            <>
              <strong>You&apos;re offline.</strong> Showing your saved data. It refreshes when you&apos;re back online.{" "}
              <button
                type="button"
                onClick={() => setGameOpen(true)}
                className="ml-1 font-bold underline underline-offset-2 cursor-pointer"
              >
                Play while you wait
              </button>
            </>
          ) : (
            <>
              <strong>Can&apos;t reach VTOP right now.</strong> Your saved data is still here. We&apos;ll retry in a few
              minutes.{" "}
              <a href={getAssetPath("/status/")} className="font-bold underline underline-offset-2">
                Status
              </a>
            </>
          )}
        </p>
        {!offline && (
          <button
            type="button"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              await checkVtopNow();
              setChecking(false);
            }}
            className="shrink-0 rounded-md border border-current/30 px-2 py-0.5 font-bold hover:bg-current/10 disabled:opacity-60 cursor-pointer"
          >
            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-label="Checking" /> : "Check now"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(problem)}
          aria-label="Dismiss"
          className="hit-expand relative shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
