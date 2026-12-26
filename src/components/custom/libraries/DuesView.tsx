"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Receipt, RefreshCcw } from "lucide-react";
import { api } from "@/lib/sync-engine";
import { runPageSync } from "@/lib/sync-engine/single-sync";
import { setTypedStorageItem, storage } from "@/lib/storage";
import { DEMO_DUES } from "@/lib/libraries/demo";
import { num, vtopDues, type LibraryDueResponse, type PatronTable } from "@/lib/libraries/koha";
import { ACTION_BUTTON, SettingBox, SettingLine } from "../header/settings/SettingBox";
import { ListSkeleton } from "../shared/primitives";

interface DuesViewProps {
  creds: { cookies: string[]; authorizedID: string; csrf: string } | null;
  isDemo?: boolean;
  refreshKey?: number;
  onTotals?: (totals: { owed: number; late: number }) => void;
}

/** VTOP's own table, when it does not list books one by one. */
function DuesTable({ table }: { table: PatronTable }) {
  const headers = table.headers || [];
  return (
    <SettingBox name={table.caption || "Library dues"} icon={Receipt} tone="sky">
      {(table.rows || []).map((row, ri) => (
        <dl key={ri} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-4 py-3.5 text-sm text-text-primary">
          {(row || []).map((cell, ci) => (
            <div key={ci} className="contents">
              <dt className="text-text-muted">{headers[ci] || ""}</dt>
              <dd className="min-w-0 break-words font-semibold">{String(cell ?? "")}</dd>
            </div>
          ))}
        </dl>
      ))}
    </SettingBox>
  );
}

export default function DuesView({ creds, isDemo, refreshKey, onTotals }: DuesViewProps) {
  const [data, setData] = useState<LibraryDueResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 250));
        setData(DEMO_DUES);
        return;
      }

      // The engine already prefetches this endpoint, so read its cache first.
      const cached = (() => {
        try {
          return storage.cache.get("library-due") as unknown as LibraryDueResponse | null;
        } catch {
          return null;
        }
      })();

      if (cached) {
        setData(cached);
        return;
      }

      if (!creds) return;
      // Single /api/finance call: fetch all finance sections and cache them.
      const res: any = await api("finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: {
          cookies: creds.cookies,
          authorizedID: creds.authorizedID,
          csrf: creds.csrf,
          section: "all",
        },
      });
      const library = (
        res?.library && typeof res.library === "object" ? { success: true, ...res.library } : res
      ) as LibraryDueResponse;
      // `success` is false when any finance page failed; only the library one matters here.
      if (!res?.library && (res as any)?.success === false) {
        setError((res as any)?.errors?.library || (res as any)?.error || "Could not load dues");
        return;
      }
      setData(library);
      try {
        storage.cache.set("library-due", library);
        if (res?.dues) setTypedStorageItem("payments_dues", res.dues);
        if (res?.receipts) setTypedStorageItem("payments_receipts", res.receipts);
        if (res?.wallet) setTypedStorageItem("payments_wallet", res.wallet);
        if (res?.bank) storage.cache.set("bank-info", res.bank);
      } catch {}
    } catch {
      setError("Couldn't load your library dues. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [creds, isDemo]);

  const refreshDues = useCallback(async () => {
    if (isDemo) {
      await load();
      return;
    }
    // Exactly this screen's endpoint through the engine: session opens,
    // progress hits 100, sheet closes. The op refreshes the same cache key
    // `load()` reads, so state mirrors it afterwards.
    setLoading(true);
    setError(null);
    try {
      const res = await runPageSync({
        title: "Library Dues",
        steps: [{ op: "bulk", args: { only: ["library-due"] } }],
        doneLine: "Library dues reloaded successfully",
      });
      if (!res) return;
      const fresh = (() => {
        try {
          return storage.cache.get("library-due") as unknown as LibraryDueResponse | null;
        } catch {
          return null;
        }
      })();
      if (fresh) setData(fresh);
    } catch {
      setError("Couldn't load your library dues. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [isDemo, load]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  // Headline figures for the landing cards
  const books = data?.books || [];
  const tables = data?.tables || [];
  const totals = vtopDues(data);
  const overdue = totals?.late ?? 0;
  useEffect(() => {
    if (data) onTotals?.(vtopDues(data)!);
  }, [data, onTotals]);

  const warning = data?.messages?.warning;
  const errorMsg = data?.messages?.error || data?.error;

  if (loading && !data) return <ListSkeleton rows={3} />;

  const refresh = (
    <button
      type="button"
      onClick={() => {
        try {
          storage.cache.remove("library-due");
        } catch {}
        void refreshDues();
      }}
      disabled={loading}
      className={`${ACTION_BUTTON} bg-surface text-text-primary`}
    >
      <RefreshCcw className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
      {loading ? "Checking" : "Check again"}
    </button>
  );
  const problem = (!data && error) || errorMsg || warning;

  return (
    <div className="space-y-5">
      <SettingBox name="Library dues" icon={Receipt} tone={overdue > 0 ? "red" : "emerald"}>
        {problem ? (
          <p
            role="status"
            className={`flex items-start gap-2 px-4 py-3 text-sm font-semibold ${
              problem === warning
                ? "bg-warning-surface text-warning-foreground"
                : "bg-danger-surface text-danger-foreground"
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {problem}
          </p>
        ) : null}
        {books.map((b, i) => {
          const days = num(b.daysOverdue);
          return (
            <SettingLine key={`${b.isbn || b.title}-${i}`} title={b.title || "Untitled"} hint={b.author || undefined}>
              <span className="shrink-0 text-right">
                <span className="block text-base font-bold tabular-nums text-text-primary">
                  ₹{num(b.dueAmount).toLocaleString("en-IN")}
                </span>
                {days > 0 ? (
                  <span className="block text-sm font-semibold text-danger-foreground">
                    {days === 1 ? "1 day late" : `${days} days late`}
                  </span>
                ) : null}
              </span>
            </SettingLine>
          );
        })}
        {data && !books.length && !tables.length && !errorMsg ? (
          <p className="flex items-center gap-2 p-4 text-base text-text-primary">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-success-foreground" aria-hidden />
            No library dues on VTOP.
          </p>
        ) : null}
        <SettingLine title="From VTOP">{refresh}</SettingLine>
      </SettingBox>

      {tables.map((t, i) => (
        <DuesTable key={i} table={t} />
      ))}
    </div>
  );
}
