"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { lookStatus, switchLook } from "@/lib/lookSwitch";

const DISMISSED_KEY = "amazecc_look_card_dismissed";

/** Offers the redesign. Shows only while the switch is running (workers/look). */
export default function LookSwitchCard({ dismissible = false }: { dismissible?: boolean }) {
  const [until, setUntil] = useState<Date | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  useEffect(() => {
    if (dismissible && localStorage.getItem(DISMISSED_KEY)) return;
    let alive = true;
    void lookStatus().then((s) => alive && setUntil(s?.until ?? null));
    return () => {
      alive = false;
    };
  }, [dismissible]);

  if (!until) return null;
  // The switch ends at midnight, so the last full day is the one before.
  const lastDay = new Date(until.getTime() - 60_000).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

  const go = async () => {
    setState("busy");
    try {
      await switchLook("new", until);
    } catch {
      setState("failed");
    }
  };

  return (
    <section
      aria-label="Try the new look"
      className="mb-4 flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40"
    >
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">Try the new look</h2>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">
            AmazeCC has a new design. Try it until {lastDay}. Your data stays, and you can switch back in Settings.
          </p>
        </div>
        {dismissible && (
          <button
            type="button"
            aria-label="Hide this"
            onClick={() => {
              localStorage.setItem(DISMISSED_KEY, "1");
              setUntil(null);
            }}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => void go()}
        disabled={state === "busy"}
        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-70 sm:self-start"
      >
        {state === "busy" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {state === "busy" ? "Getting it ready" : "Try it"}
      </button>
      {state === "failed" && (
        <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          That didn&apos;t work, so nothing changed. Check your connection and try again.
        </p>
      )}
    </section>
  );
}
