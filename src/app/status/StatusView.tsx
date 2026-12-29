"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bus,
  CircleCheck,
  CircleX,
  GraduationCap,
  Loader2,
  RefreshCw,
  Server,
  Smartphone,
  TriangleAlert,
} from "lucide-react";
import ThemeToggle from "@/components/custom/ThemeToggle";
import { type ServiceState, type Verdict, verdict, vtopState } from "@/lib/serviceStatus";
import { useServiceChecks } from "@/lib/useServiceChecks";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const GREEN = "text-emerald-700 dark:text-emerald-300";
const AMBER = "text-amber-800 dark:text-amber-300";
const RED = "text-rose-700 dark:text-rose-300";
const GREY = "text-slate-600 dark:text-gray-400";

const STATE: Record<ServiceState, { word: string; dot: string; text: string }> = {
  checking: { word: "Checking", dot: "bg-slate-400 motion-safe:animate-pulse", text: GREY },
  up: { word: "Working", dot: "bg-emerald-500", text: GREEN },
  slow: { word: "Slow", dot: "bg-amber-500", text: AMBER },
  unsure: { word: "Not sure", dot: "bg-amber-500", text: AMBER },
  down: { word: "Down", dot: "bg-rose-500", text: RED },
};
const TONE: Record<Verdict["tone"], { icon: Icon; card: string; text: string }> = {
  checking: { icon: Loader2, card: "border-border-strong bg-surface dark:border-border", text: GREY },
  good: { icon: CircleCheck, card: "border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40", text: GREEN },
  warning: { icon: TriangleAlert, card: "border-amber-500/40 bg-amber-50 dark:bg-amber-950/40", text: AMBER },
  bad: { icon: CircleX, card: "border-rose-500/40 bg-rose-50 dark:bg-rose-950/40", text: RED },
};

/**
 * Public status page: is it AmazeCC, VTOP or my own internet? One answer first,
 * then each part. It keeps itself up to date while it is open.
 */
export default function StatusView() {
  const { checks, busy, at, run } = useServiceChecks();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const answer = verdict(checks);
  const { icon: AnswerIcon, card, text } = TONE[answer.tone];
  const reach = (state: ServiceState): ServiceState => (checks.online ? state : "unsure");
  const rows: { name: string; what: string; icon: Icon; state: ServiceState }[] = [
    { name: "Your internet", what: "This device", icon: Smartphone, state: checks.online ? "up" : "down" },
    { name: "AmazeCC", what: "Signing in and syncing", icon: Server, state: reach(checks.api) },
    { name: "VTOP", what: "Marks, attendance, timetable", icon: GraduationCap, state: vtopState(checks) },
    { name: "Campus info", what: "Mess menus and buses", icon: Bus, state: reach(checks.campus) },
  ];

  return (
    <main className="min-h-[100dvh] bg-slate-50/60 px-4 pb-10 pt-[calc(env(safe-area-inset-top,0px)+1rem)] font-sans text-slate-900 dark:bg-background dark:text-white">
      <div className="mx-auto max-w-lg space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-700 transition-colors hover:text-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-white/10 dark:bg-neutral-900 dark:text-gray-200 dark:hover:text-indigo-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to AmazeCC
          </Link>
          {mounted ? <ThemeToggle /> : null}
        </div>

        <h1 className="pt-2 font-[family-name:var(--font-outfit)] text-[32px] font-black leading-tight tracking-tight">
          Status
        </h1>

        <section role="status" className={`flex items-start gap-3 rounded-2xl border p-4 ${card}`}>
          <AnswerIcon
            className={`mt-0.5 h-6 w-6 shrink-0 ${text} ${answer.tone === "checking" ? "motion-safe:animate-spin" : ""}`}
            aria-hidden
          />
          <div className="min-w-0">
            <p className={`text-lg font-extrabold leading-tight ${text}`}>{answer.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-gray-200">{answer.detail}</p>
          </div>
        </section>

        <ul className="card-surface divide-y divide-slate-200 rounded-2xl border border-border-strong dark:divide-white/[0.08] dark:border-border">
          {rows.map(({ name, what, icon: RowIcon, state }) => (
            <li key={name} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                <RowIcon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{name}</span>
                <span className="block text-xs text-slate-600 dark:text-gray-400">{what}</span>
              </span>
              <span className={`flex shrink-0 items-center gap-1.5 text-xs font-bold ${STATE[state].text}`}>
                <span className={`h-2 w-2 rounded-full ${STATE[state].dot}`} aria-hidden />
                {STATE[state].word}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-gray-400">
            {at ? (
              <>
                Checked at {at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                <br />
                Updates every minute
              </>
            ) : null}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-70 dark:border-white/10 dark:bg-neutral-900 dark:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "motion-safe:animate-spin" : ""}`} aria-hidden />
            {busy ? "Checking" : "Check again"}
          </button>
        </div>

        {answer.tone === "good" || answer.tone === "warning" ? (
          <p className="text-sm text-slate-600 dark:text-gray-400">
            Still having trouble?{" "}
            <Link
              href="/?tab=feedback&category=bug"
              className="font-bold text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
            >
              Report a problem
            </Link>
          </p>
        ) : null}
      </div>
    </main>
  );
}
