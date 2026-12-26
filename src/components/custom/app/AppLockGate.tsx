"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Fingerprint } from "lucide-react";
import LogoMark from "../shared/LogoMark";
import { ERROR_PRIMARY, ERROR_SECONDARY } from "../shared/ErrorScreen";
import { AppLockError, getAppLockState, subscribeAppLock, unlockApp, watchForAway } from "@/lib/appLock";
import { clearStorageKeepingPrivateSignIn } from "@/lib/privateSignIn/preference";

function LockScreen() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [leaving, setLeaving] = useState(false);
  const asked = useRef(false);

  const unlock = useCallback(async (quiet = false) => {
    setBusy(true);
    setProblem("");
    try {
      await unlockApp();
    } catch (err) {
      // Some browsers only show their check after a tap, so the first try fails quietly.
      if (!quiet) setProblem(err instanceof AppLockError ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void unlock(true);
  }, [unlock]);

  const signOut = () => {
    clearStorageKeepingPrivateSignIn();
    window.location.reload();
  };

  return (
    <main className="app-lock-screen flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <LogoMark />
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold text-text-heading">AmazeCC is locked</h1>
        <p className="text-sm text-text-muted">Use your fingerprint, face or device PIN to open it.</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-3">
        {/* Not disabled while busy: on some phones the check closes without telling us. */}
        <button type="button" onClick={() => void unlock()} aria-busy={busy} className={ERROR_PRIMARY}>
          <Fingerprint size={18} aria-hidden />
          Unlock
        </button>
        <p role="status" className="text-sm font-medium text-danger-foreground empty:hidden">
          {problem}
        </p>
        {leaving ? (
          <div className="space-y-3 rounded-[14px] border-2 border-border-ink bg-surface p-4">
            <p className="text-sm text-text-primary">
              This removes your logins and everything AmazeCC has saved on this device, including tasks and FFCS plans.
              You can then sign in with your VTOP password.
            </p>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={signOut} className={ERROR_SECONDARY}>
                Sign out and clear
              </button>
              <button type="button" onClick={() => setLeaving(false)} className={ERROR_SECONDARY}>
                Go back
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLeaving(true)}
            className="min-h-11 cursor-pointer text-sm font-bold text-text-muted underline underline-offset-4"
          >
            Can&rsquo;t unlock?
          </button>
        )}
      </div>
    </main>
  );
}

/**
 * Shows the lock screen instead of the app while App lock is locked. The
 * prerendered page can't know, so an early script in layout.tsx hides it with
 * the `app-locked` class until this has decided.
 */
export default function AppLockGate({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribeAppLock, getAppLockState, () => "off" as const);

  useEffect(() => watchForAway(), []);
  useEffect(() => {
    if (state !== "locked") document.documentElement.classList.remove("app-locked");
  }, [state]);

  if (state === "locked") return <LockScreen />;
  return <div className="app-lock-content contents">{children}</div>;
}
