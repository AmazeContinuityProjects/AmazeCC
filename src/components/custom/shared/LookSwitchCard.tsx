"use client";

import { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { getAppLockState, turnOffAppLock } from "@/lib/appLock";
import { lookStatus, switchLook } from "@/lib/lookSwitch";
import { ACTION_BUTTON, SettingBox, SettingLine } from "../header/settings/SettingBox";

/** The usual site has no App lock: do not leave one behind. */
async function goBack(): Promise<void> {
  if (getAppLockState() !== "off") await turnOffAppLock();
  await switchLook("normal");
}

/** The way back to the usual look. Shows only while the switch is running (workers/look). */
export default function LookSwitchCard() {
  const [until, setUntil] = useState<Date | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  useEffect(() => {
    let alive = true;
    void lookStatus().then((s) => alive && setUntil(s?.until ?? null));
    return () => {
      alive = false;
    };
  }, []);

  if (!until) return null;
  const lastDay = new Date(until.getTime() - 60_000).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

  return (
    <SettingBox name="You're trying the new look" icon={Undo2} tone="red">
      <SettingLine title="Go back" hint={`You can switch either way until ${lastDay}. Your data stays.`}>
        <button
          type="button"
          disabled={state === "busy"}
          onClick={() => {
            setState("busy");
            goBack().catch(() => setState("failed"));
          }}
          className={`${ACTION_BUTTON} bg-surface text-text-primary`}
        >
          {state === "busy" ? "Switching" : "Usual look"}
        </button>
      </SettingLine>
      {state === "failed" ? (
        <p role="alert" className="bg-danger-surface px-4 py-3 text-sm font-semibold text-danger-foreground">
          That didn&apos;t work, so nothing changed. Check your connection and try again.
        </p>
      ) : null}
    </SettingBox>
  );
}
