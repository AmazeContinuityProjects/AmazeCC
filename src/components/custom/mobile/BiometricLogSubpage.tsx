"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, Clock, Fingerprint, RefreshCcw, CalendarDays, CheckCircle2, AlertTriangle } from "lucide-react";
import { syncEngine } from "@/lib/sync-engine";
import {
  EmptyPanel,
  ListShell,
  SectionHeader,
  SegmentedControl,
  StatTile,
  SubpageScreen,
  ToneBadge,
} from "../shared/primitives";
import { LIST_ROW, TEXT_BLOCK, TONE_TEXT } from "@/lib/uiTokens";

type Tone = "emerald" | "amber" | "red" | "zinc";

export interface BiometricPunch {
  venue: string;
  time: string;
  status: string;
}

export interface BiometricDay {
  date: string;
  biometric: BiometricPunch[];
}

const BIOMETRIC_CACHE_KEY = "amazecc_biometric_log";

function readCachedBiometric(): { fetchedAt: number; data: BiometricDay[] } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(BIOMETRIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.data)) {
      return { fetchedAt: Number(parsed.fetchedAt) || 0, data: parsed.data };
    }
  } catch {}
  return null;
}

function classifyPunch(status: string): { tone: Tone; dot: string; isPosted: boolean } {
  const norm = String(status || "").toLowerCase();
  if (norm === "posted") {
    return { tone: "emerald", dot: "bg-emerald-500", isPosted: true };
  }
  if (norm.includes("multiple")) {
    return { tone: "amber", dot: "bg-amber-500", isPosted: false };
  }
  if (norm.includes("before") || norm.includes("outside")) {
    return { tone: "red", dot: "bg-red-500", isPosted: false };
  }
  return { tone: "zinc", dot: "bg-zinc-400", isPosted: false };
}

export default function BiometricLogSubpage({ onBack }: { onBack: () => void }) {
  const [days, setDays] = useState<BiometricDay[]>(() => readCachedBiometric()?.data ?? []);
  const [fetchedAt, setFetchedAt] = useState<number>(() => readCachedBiometric()?.fetchedAt ?? 0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"All" | "Posted" | "Issues">("All");

  const fetchBiometric = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await syncEngine.syncBackground<BiometricDay[]>("biometric", { days: 7 });
      const list = Array.isArray(result) ? result : [];
      setDays(list);
      setFetchedAt(Date.now());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load biometric attendance.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedBiometric();
    // Auto-fetch if never fetched or cache is older than 15 minutes
    if (!cached || Date.now() - cached.fetchedAt > 15 * 60 * 1000) {
      void fetchBiometric();
    }
  }, [fetchBiometric]);

  const stats = useMemo(() => {
    let total = 0;
    let posted = 0;
    let issues = 0;
    for (const day of days) {
      for (const punch of day.biometric ?? []) {
        total++;
        if (classifyPunch(punch.status).isPosted) posted++;
        else issues++;
      }
    }
    return { total, posted, issues, activeDays: days.length };
  }, [days]);

  const filteredDays = useMemo(() => {
    if (filter === "All") return days;
    return days
      .map((day) => ({
        ...day,
        biometric: (day.biometric ?? []).filter((p) => {
          const isPosted = classifyPunch(p.status).isPosted;
          return filter === "Posted" ? isPosted : !isPosted;
        }),
      }))
      .filter((day) => day.biometric.length > 0);
  }, [days, filter]);

  const lastUpdatedLabel = useMemo(() => {
    if (!fetchedAt) return null;
    try {
      return new Date(fetchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return null;
    }
  }, [fetchedAt]);

  return (
    <SubpageScreen id="biometric-log" className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-surface-secondary hover:bg-zinc-200/70 dark:hover:bg-zinc-800 border border-border-muted text-text-heading transition-colors cursor-pointer shrink-0"
            aria-label="Back to Home"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-text-heading font-outfit truncate flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-indigo-500 shrink-0" />
              <span>Biometric Attendance Log</span>
            </h1>
            <p className="text-xs text-text-secondary truncate">
              Last 7 days from VTOP{lastUpdatedLabel ? ` • Updated ${lastUpdatedLabel}` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchBiometric()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Syncing…" : "Refresh"}</span>
        </button>
      </div>

      {/* Summary Hero Tiles */}
      <div className="grid grid-cols-3 gap-2.5">
        <StatTile
          label="Total Punches"
          value={String(stats.total)}
          sub={`${stats.activeDays} day${stats.activeDays === 1 ? "" : "s"}`}
          tone="indigo"
        />
        <StatTile label="Posted" value={String(stats.posted)} sub="Synced to VTOP" tone="emerald" />
        <StatTile
          label="Flagged"
          value={String(stats.issues)}
          sub="Late / multiple"
          tone={stats.issues > 0 ? "amber" : "zinc"}
        />
      </div>

      {/* Filter */}
      <div className="px-1">
        <SegmentedControl
          scroll
          value={filter}
          onChange={(v) => setFilter(v as "All" | "Posted" | "Issues")}
          options={[
            { value: "All", label: `All (${stats.total})` },
            { value: "Posted", label: `Posted (${stats.posted})` },
            { value: "Issues", label: `Flagged (${stats.issues})` },
          ]}
        />
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void fetchBiometric()}
            className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 font-bold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Content */}
      {loading && days.length === 0 ? (
        <EmptyPanel variant="dashed" title="Fetching biometric punches from VTOP…" />
      ) : filteredDays.length === 0 ? (
        <EmptyPanel
          variant="dashed"
          title={
            days.length === 0 ? "No biometric punches recorded in the last 7 days." : "No records under this filter."
          }
        />
      ) : (
        <div className="space-y-5">
          {filteredDays.map((day) => (
            <div key={day.date} className="space-y-2.5">
              <SectionHeader icon={CalendarDays} title={day.date} count={day.biometric.length} />
              <ListShell>
                {day.biometric.map((punch, idx) => {
                  const { tone, dot, isPosted } = classifyPunch(punch.status);
                  return (
                    <div key={`${day.date}-${idx}`} className={LIST_ROW}>
                      <span className={`flex items-center gap-3 ${TEXT_BLOCK}`}>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                        <span className="min-w-0">
                          <span className="block font-bold text-sm text-text-heading truncate font-outfit leading-tight">
                            {punch.venue}
                          </span>
                          <span className={`block text-xs font-medium mt-0.5 ${TONE_TEXT[tone]}`}>{punch.status}</span>
                        </span>
                      </span>

                      <ToneBadge tone={tone}>
                        {isPosted ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>{punch.time}</span>
                      </ToneBadge>
                    </div>
                  );
                })}
              </ListShell>
            </div>
          ))}
        </div>
      )}
    </SubpageScreen>
  );
}
