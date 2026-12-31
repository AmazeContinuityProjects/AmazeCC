"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { hasPin, isLocked, unlock } from "./appLock";

export default function AppLockGate({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setLocked(enabled && isLocked());
    setReady(true);
  }, [enabled]);

  // Avoid flashing protected content on first paint when lock is active.
  if (enabled && !ready) return <div className="min-h-[40vh]" aria-hidden="true" />;

  if (!enabled || !locked || !hasPin()) return <>{children}</>;

  const onUnlock = () => {
    if (unlock(pin)) {
      setLocked(false);
      setPin("");
      setError("");
    } else {
      setError("Incorrect PIN.");
    }
  };

  return (
    <div className="min-h-[40vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-foreground" />
          <h2 className="text-base font-extrabold text-foreground">App locked</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Enter your local PIN to continue. (Local UI lock; home screen only.)
        </p>
        <input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onUnlock();
          }}
          placeholder="PIN"
          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
          aria-label="Unlock PIN"
        />
        {error ? <p className="text-xs text-red-500">{error}</p> : null}
        <button
          type="button"
          onClick={onUnlock}
          className="w-full rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
        >
          Unlock
        </button>
      </div>
    </div>
  );
}
