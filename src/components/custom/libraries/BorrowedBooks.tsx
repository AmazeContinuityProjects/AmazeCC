"use client";

import { AlertTriangle, BookOpen, CalendarClock } from "lucide-react";
import type { Loan } from "@/lib/libraries/koha";
import { SettingBox, SettingLine } from "../header/settings/SettingBox";

/** Whole days until a "2027-01-05" date; null when it could not be read. */
export function daysUntil(due: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(due);
  if (!m) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((new Date(+m[1], +m[2] - 1, +m[3]).getTime() - today) / 86_400_000);
}

export function dueWords(days: number | null): string {
  if (days === null) return "";
  if (days < 0) return days === -1 ? "1 day late" : `${-days} days late`;
  if (days === 0) return "Due today";
  return days === 1 ? "Due tomorrow" : `${days} days left`;
}

/** The books the student has now, soonest due first. */
export default function BorrowedBooks({ loans }: { loans: Loan[] }) {
  return (
    <SettingBox name="Books you have" icon={BookOpen} tone="emerald">
      {loans.length === 0 ? (
        <p className="p-4 text-base text-text-primary">No borrowed books.</p>
      ) : (
        loans.map((l, i) => {
          const days = daysUntil(l.due);
          const [y, m, d] = l.due.split("-").map(Number);
          const date =
            days === null
              ? l.dueText
              : new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
          const late = days !== null && days < 0;
          const soon = days !== null && days >= 0 && days <= 2;
          const Icon = late ? AlertTriangle : CalendarClock;
          return (
            <SettingLine
              key={`${l.title}-${i}`}
              title={l.title}
              hint={[l.author, `Due ${date}`].filter(Boolean).join(" · ")}
            >
              {days !== null ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-[6px] border-2 border-border-ink px-2 py-1 text-xs font-bold ${
                    late
                      ? "bg-danger-surface text-danger-foreground"
                      : soon
                        ? "bg-warning-surface text-warning-foreground"
                        : "bg-surface text-text-primary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {dueWords(days)}
                </span>
              ) : null}
            </SettingLine>
          );
        })
      )}
    </SettingBox>
  );
}
