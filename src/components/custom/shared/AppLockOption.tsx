"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Fingerprint } from "lucide-react";
import SwitchCard from "./SwitchCard";
import {
  AppLockError,
  canUseAppLock,
  getAppLockMode,
  subscribeAppLock,
  turnOffAppLock,
  turnOnAppLock,
} from "@/lib/appLock";

const TEXT = {
  off: "Ask for your fingerprint, face or device PIN when AmazeCC opens, and before showing a password.",
  sealed:
    "On. Your saved logins can't be opened without your fingerprint, face or device PIN. Signing out turns this off.",
  screen:
    "On, as a lock screen only. This browser can't also lock the saved logins themselves. Signing out turns this off.",
  unavailable: "Not available here. It needs a fingerprint, face or PIN unlock that this browser can use.",
};

/** The App lock switch in Profile. */
export default function AppLockOption() {
  const mode = useSyncExternalStore(subscribeAppLock, getAppLockMode, () => null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    void canUseAppLock().then(setAvailable);
  }, []);

  const change = async () => {
    setBusy(true);
    setProblem("");
    try {
      if (mode) await turnOffAppLock();
      else await turnOnAppLock();
    } catch (err) {
      setProblem(err instanceof AppLockError ? err.message : "Something went wrong. App lock was not changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <SwitchCard
        icon={Fingerprint}
        title="App lock"
        description={mode ? TEXT[mode] : available === false ? TEXT.unavailable : TEXT.off}
        checked={mode !== null}
        onChange={() => void change()}
        disabled={busy || (!mode && !available)}
      />
      <p role="status" className="px-1 text-xs font-medium text-danger-foreground empty:hidden">
        {problem}
      </p>
    </div>
  );
}
