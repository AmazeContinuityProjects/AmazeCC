"use client";

import { useState } from "react";
import { Lock, Unlock, ShieldOff } from "lucide-react";
import { clearPin, hasPin, lockNow, setPin } from "./appLock";

export default function AppLockPanel() {
  const [pin, setPinValue] = useState("");
  const [status, setStatus] = useState<string>("");
  const [configured, setConfigured] = useState<boolean>(() => hasPin());

  const onSet = () => {
    if (pin.trim().length < 4) {
      setStatus("PIN must be at least 4 digits.");
      return;
    }
    setPin(pin.trim());
    setConfigured(true);
    setPinValue("");
    setStatus("PIN set. You can lock the app now.");
  };

  const onClear = () => {
    clearPin();
    setConfigured(false);
    setPinValue("");
    setStatus("App lock cleared.");
  };

  const onLock = () => {
    if (!hasPin()) {
      setStatus("Set a PIN first.");
      return;
    }
    lockNow();
    setStatus("Locked. Reload or navigate to see the lock screen.");
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-3" data-feature="app-lock">
      <div>
        <h3 className="text-sm font-extrabold text-foreground">App lock</h3>
        <p className="text-xs text-muted-foreground">
          Local PIN lock (this device only). Available in both design systems.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPinValue(e.target.value)}
          placeholder={configured ? "New PIN (4+ digits)" : "Set PIN (4+ digits)"}
          className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          aria-label="App lock PIN"
        />
        <button
          type="button"
          onClick={onSet}
          className="inline-flex items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Lock className="h-4 w-4" /> Set PIN
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          <Unlock className="h-4 w-4" /> Lock now
        </button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          <ShieldOff className="h-4 w-4" /> Clear PIN
        </button>
        <span className="text-xs text-muted-foreground self-center">
          {configured ? "PIN configured" : "No PIN set"}
        </span>
      </div>
      {status ? <p className="text-xs text-muted-foreground">{status}</p> : null}
    </section>
  );
}
