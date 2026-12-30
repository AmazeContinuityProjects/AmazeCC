"use client";

import type { ComponentType } from "react";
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
import { type ServiceState, type Verdict, verdict, vtopState } from "@/lib/serviceStatus";
import { useServiceChecks } from "@/lib/useServiceChecks";
import { getAssetPath } from "@/lib/utils";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const WORD: Record<ServiceState, string> = {
  checking: "Checking",
  up: "Working",
  slow: "Slow",
  down: "Down",
  unsure: "Not sure",
};
const BADGE: Record<ServiceState, string> = {
  checking: "bg-surface-secondary text-text-muted",
  up: "bg-success-surface text-success-foreground",
  slow: "bg-warning-surface text-warning-foreground",
  unsure: "bg-warning-surface text-warning-foreground",
  down: "bg-danger-surface text-danger-foreground",
};
const TONE: Record<Verdict["tone"], { icon: Icon; card: string }> = {
  checking: { icon: Loader2, card: "bg-surface text-text-muted" },
  good: { icon: CircleCheck, card: "bg-success-surface text-success-foreground" },
  warning: { icon: TriangleAlert, card: "bg-warning-surface text-warning-foreground" },
  bad: { icon: CircleX, card: "bg-danger-surface text-danger-foreground" },
};

/**
 * Public status page: is it AmazeCC, VTOP or my own internet? One answer first,
 * then each part. It keeps itself up to date while it is open.
 */
export default function StatusView() {
  const { checks, busy, at, run } = useServiceChecks();
  const answer = verdict(checks);
  const { icon: AnswerIcon, card } = TONE[answer.tone];
  const reach = (state: ServiceState): ServiceState => (checks.online ? state : "unsure");
  const rows: { name: string; what: string; icon: Icon; state: ServiceState }[] = [
    { name: "Your internet", what: "This device", icon: Smartphone, state: checks.online ? "up" : "down" },
    { name: "AmazeCC", what: "Signing in and syncing", icon: Server, state: reach(checks.api) },
    { name: "VTOP", what: "Marks, attendance, timetable", icon: GraduationCap, state: vtopState(checks) },
    { name: "Campus info", what: "Mess menus and buses", icon: Bus, state: reach(checks.campus) },
  ];

  return (
    <main className="min-h-[100dvh] bg-background px-4 pb-10 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] text-text-primary">
      <div className="mx-auto max-w-lg space-y-5">
        <a
          href={getAssetPath("/")}
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-border-ink bg-primary px-3.5 text-sm font-bold text-primary-foreground shadow-brutal-sm brutal-press"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to AmazeCC
        </a>

        <h1 className="font-title text-3xl font-extrabold text-text-heading">Status</h1>

        <section
          role="status"
          className={`flex items-start gap-3 rounded-[14px] border border-border-ink p-4 shadow-brutal-md ${card}`}
        >
          <AnswerIcon
            className={`mt-0.5 h-7 w-7 shrink-0 ${answer.tone === "checking" ? "motion-safe:animate-spin" : ""}`}
            aria-hidden
          />
          <div className="min-w-0">
            <p className="font-title text-xl font-extrabold leading-tight">{answer.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-text-primary">{answer.detail}</p>
          </div>
        </section>

        <ul className="divide-y divide-border-muted rounded-[14px] border border-border-ink bg-surface shadow-brutal-md">
          {rows.map(({ name, what, icon: RowIcon, state }) => (
            <li key={name} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-border-ink bg-secondary text-secondary-foreground">
                <RowIcon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{name}</span>
                <span className="block text-xs text-text-muted">{what}</span>
              </span>
              <span
                className={`shrink-0 rounded-[6px] border border-border-ink px-2 py-0.5 text-xs font-bold ${BADGE[state]}`}
              >
                {WORD[state]}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-text-muted">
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
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-border-ink bg-surface px-4 text-sm font-bold shadow-brutal-sm brutal-press disabled:opacity-70"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "motion-safe:animate-spin" : ""}`} aria-hidden />
            {busy ? "Checking" : "Check again"}
          </button>
        </div>

        {answer.tone === "good" || answer.tone === "warning" ? (
          <p className="text-sm text-text-muted">
            Still having trouble?{" "}
            <a
              href={getAssetPath("/?tab=feedback&category=bug")}
              className="font-bold text-text-primary underline underline-offset-4"
            >
              Report a problem
            </a>
          </p>
        ) : null}
      </div>
    </main>
  );
}
