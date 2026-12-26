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
      className="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50 py-1 pl-3.5 pr-1 dark:border-indigo-900/60 dark:bg-indigo-950/40"
    >
      <div className="flex min-h-11 items-center gap-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Try the new look</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Until {lastDay}
            {dismissible ? null : ". Your data stays, and you can switch back in Settings."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void go()}
          disabled={state === "busy"}
          aria-label={state === "busy" ? "Getting it ready" : "Try it"}
          className="group flex min-h-11 shrink-0 cursor-pointer items-center"
        >
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-bold text-white group-hover:bg-indigo-700 group-disabled:opacity-70">
            {state === "busy" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {state === "busy" ? "Wait" : "Try it"}
          </span>
        </button>
        {dismissible ? (
          <button
            type="button"
            aria-label="Hide this"
            onClick={() => {
              localStorage.setItem(DISMISSED_KEY, "1");
              setUntil(null);
            }}
            className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <span className="w-2" aria-hidden="true" />
        )}
      </div>
      {state === "failed" && (
        <p role="alert" className="pb-2 pr-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          That didn&apos;t work, so nothing changed. Check your connection and try again.
        </p>
      )}
    </section>
  );
}
