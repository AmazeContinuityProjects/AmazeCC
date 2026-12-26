"use client";

import type { ReactNode } from "react";
import { AlertTriangle, BookOpen, Receipt, Search, type LucideIcon } from "lucide-react";
import { num, stripCheckinPrefix, stripKohaSuffix, stripSearchPrefix } from "@/lib/libraries/koha";
import type { PatronPage, PatronPages } from "@/lib/libraries/koha";
import { SettingBox, SettingLine } from "../header/settings/SettingBox";

type Cell = (label: string) => string;
interface Line {
  title: string;
  hint?: string;
  right?: ReactNode;
}

/** "2026-06-15" and "15/06/2026" read as "15 June 2026"; anything else stays as it is. */
export function plainDate(text: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  const [y, m, d] = iso ? iso.slice(1).map(Number) : dmy ? [dmy[3], dmy[2], dmy[1]].map(Number) : [0, 0, 0];
  if (!y || m > 12 || d > 31) return text;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

const rupees = (value: string) => `₹${num(value).toFixed(2)}`;

function charge(cell: Cell): Line {
  const left = cell("Amount outstanding");
  const paid = left !== "" && num(left) === 0;
  return {
    title: cell("Description") || cell("Type") || "Charge",
    hint: [cell("Description") ? cell("Type") : "", plainDate(cell("Created"))].filter(Boolean).join(" · "),
    right: (
      <span className="shrink-0 text-right">
        <span className="block text-base font-bold tabular-nums text-text-primary">{rupees(cell("Amount"))}</span>
        {paid ? (
          <span className="block text-sm font-semibold text-success-foreground">Paid</span>
        ) : left ? (
          <span className="block text-sm font-semibold text-danger-foreground">{rupees(left)} to pay</span>
        ) : null}
      </span>
    ),
  };
}

function pastLoan(cell: Cell): Line {
  const date = cell("Date");
  return {
    title: stripKohaSuffix(cell("Title")) || "Untitled",
    hint: [cell("Author"), date.includes("Check-in") ? `Returned ${plainDate(stripCheckinPrefix(date))}` : ""]
      .filter(Boolean)
      .join(" · "),
  };
}

function pastSearch(cell: Cell): Line {
  const found = cell("Results");
  return {
    title: stripSearchPrefix(cell("Search")).replace(/^(kw|ti|au|su|nb)[,:]\s*/i, "") || "Unknown search",
    hint: [plainDate(cell("Date")), found ? `${found} ${found === "1" ? "book" : "books"}` : ""]
      .filter(Boolean)
      .join(" · "),
  };
}

const SECTIONS: { key: string; name: string; icon: LucideIcon; tone: string; none: string; line: (c: Cell) => Line }[] =
  [
    { key: "charges", name: "Charges", icon: Receipt, tone: "red", none: "No charges.", line: charge },
    {
      key: "checkouts",
      name: "Books you had",
      icon: BookOpen,
      tone: "sky",
      none: "No books borrowed before.",
      line: pastLoan,
    },
    {
      key: "history",
      name: "Your searches",
      icon: Search,
      tone: "violet",
      none: "No saved searches.",
      line: pastSearch,
    },
  ];

function linesOf(page: PatronPage, line: (c: Cell) => Line): Line[] {
  return (page.tables ?? []).flatMap((table) =>
    (table.rows ?? [])
      // "You have no charges" comes as a row of one cell.
      .filter((row) => row.length > 1)
      .map((row) =>
        line((label) => {
          const i = (table.headers ?? []).indexOf(label);
          return i >= 0 ? String(row[i] ?? "").trim() : "";
        }),
      ),
  );
}

/** Charges, past loans and searches from the library account. */
export default function AccountPages({ pages }: { pages: PatronPages }) {
  return (
    <>
      {SECTIONS.map(({ key, name, icon, tone, none, line }) => {
        const page = pages[key];
        if (!page) return null;
        const lines = linesOf(page, line);
        return (
          <SettingBox key={key} name={name} icon={icon} tone={tone}>
            {(page.alerts ?? []).map((alert) => (
              <p
                key={alert}
                className="flex items-start gap-2 bg-warning-surface px-4 py-3 text-sm font-semibold text-warning-foreground"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {alert}
              </p>
            ))}
            {lines.length === 0 && !page.alerts?.length ? (
              <p className="p-4 text-base text-text-primary">{none}</p>
            ) : (
              lines.map((l, i) => (
                <SettingLine key={i} title={l.title} hint={l.hint || undefined}>
                  {l.right}
                </SettingLine>
              ))
            )}
          </SettingBox>
        );
      })}
    </>
  );
}
