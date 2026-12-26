"use client";

import { AlertTriangle, Loader2, LogOut, RefreshCcw, User } from "lucide-react";
import type { Loan, PatronPages } from "@/lib/libraries/koha";
import { FIELD_INPUT } from "@/lib/libraries/ui";
import { ACTION_BUTTON, SettingBox, SettingLine } from "../header/settings/SettingBox";
import AccountPages from "./AccountPages";
import BorrowedBooks from "./BorrowedBooks";

/** "today at 3:40 pm", "yesterday at …" or "on 20 December". */
export function checkedWords(at: number, now = new Date()): string {
  const d = new Date(at);
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(d)) / 86_400_000);
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (days <= 0) return `today at ${time}`;
  if (days === 1) return `yesterday at ${time}`;
  return `on ${d.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}`;
}

interface Props {
  connected: boolean;
  name: string;
  card: string;
  password: string;
  setCard: (v: string) => void;
  setPassword: (v: string) => void;
  busy: boolean;
  error: string | null;
  loans: Loan[] | null;
  pages: PatronPages | null;
  checkedAt: number | null;
  /** Signs in with the card and password on screen; also used to check again. */
  onLogin: () => void;
  onLogout: () => void;
}

export default function AccountScreen(p: Props) {
  const error = p.error ? (
    <p
      role="alert"
      className="flex items-start gap-2 bg-danger-surface px-4 py-3 text-sm font-semibold text-danger-foreground"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {p.error}
    </p>
  ) : null;

  if (!p.connected) {
    return (
      <SettingBox name="Sign in to the library" icon={User} tone="emerald">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            p.onLogin();
          }}
          className="space-y-4 p-4"
        >
          <p className="text-sm text-text-muted">
            See the books you have and when to return them, and search VIT&apos;s catalogue. Use your library card
            number and library password, not your VTOP one.
          </p>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-text-primary">Library card number</span>
            <input
              value={p.card}
              onChange={(e) => p.setCard(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              className={FIELD_INPUT}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-text-primary">Library password</span>
            <input
              type="password"
              value={p.password}
              onChange={(e) => p.setPassword(e.target.value)}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </label>
          <button
            type="submit"
            disabled={p.busy || !p.card.trim() || !p.password.trim()}
            className={`${ACTION_BUTTON} w-full bg-primary text-primary-foreground`}
          >
            {p.busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            {p.busy ? "Signing in" : "Sign in"}
          </button>
          <p className="text-sm text-text-muted">
            Saved encrypted on this device. It goes through our server to the library, and we don&apos;t keep it.
          </p>
        </form>
        {error}
      </SettingBox>
    );
  }

  return (
    <div className="space-y-5">
      {p.loans ? <BorrowedBooks loans={p.loans} /> : null}
      <SettingBox name="Your library account" icon={User} tone="amber">
        {p.name || p.card ? (
          <SettingLine title={p.name || `Card ${p.card}`} hint={p.name && p.card ? `Card ${p.card}` : undefined} />
        ) : null}
        <SettingLine title="Last checked" hint={p.checkedAt ? checkedWords(p.checkedAt) : "Not yet"}>
          <button
            type="button"
            onClick={p.onLogin}
            disabled={p.busy}
            className={`${ACTION_BUTTON} bg-surface text-text-primary`}
          >
            <RefreshCcw className={`h-4 w-4 ${p.busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
            {p.busy ? "Checking" : "Check again"}
          </button>
        </SettingLine>
        {error}
        <SettingLine title="Sign out" hint="Removes the library password from this device.">
          <button type="button" onClick={p.onLogout} className={`${ACTION_BUTTON} bg-surface text-text-primary`}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </button>
        </SettingLine>
      </SettingBox>
      {p.pages ? <AccountPages pages={p.pages} /> : null}
    </div>
  );
}
