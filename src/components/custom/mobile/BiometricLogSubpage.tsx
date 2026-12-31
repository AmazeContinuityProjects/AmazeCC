"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, AlertTriangle } from "lucide-react";
import { syncEngine } from "@/lib/sync-engine";
import {
  EmptyPanel,
  InsightCarousel,
  ListShell,
  PageShell,
  ReloadButton,
  SectionHeader,
  SegmentedControl,
  StatTile,
  SubpageScreen,
  useCarousel,
  type InsightSlide,
} from "../shared/primitives";
import { LIST_ROW, TEXT_BLOCK, TONE_TEXT } from "@/lib/uiTokens";
import { getBiometricSlots, getBiometricSubject } from "@/lib/biometricSubject";
import type { attendanceItem } from "@/types/data/attendance";
import type { CalendarResult } from "@/types/data/semTT";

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
  return { tone: "zinc", dot: "bg-text-muted/50", isPosted: false };
}

export default function BiometricLogSubpage({
  onBack,
  courses = [],
  calendars = [],
}: {
  onBack: () => void;
  courses?: attendanceItem[];
  calendars?: CalendarResult[];
}) {
  const [days, setDays] = useState<BiometricDay[]>(() => readCachedBiometric()?.data ?? []);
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load biometric attendance.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedBiometric();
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

  const heroSlides = useMemo<InsightSlide[]>(
    () => [
      {
        id: "posted",
        label: "Posted",
        value: String(stats.posted),
        sub: "Synced to VTOP",
        badge: "Posted",
        tone: "emerald",
      },
      {
        id: "flagged",
        label: "Flagged",
        value: String(stats.issues),
        sub: "Late / multiple",
        badge: stats.issues > 0 ? "Review" : "Clear",
        tone: stats.issues > 0 ? "amber" : "zinc",
      },
      {
        id: "days",
        label: "Active Days",
        value: String(stats.activeDays),
        sub: "Last 7 days",
        badge: "Window",
        tone: "indigo",
      },
    ],
    [stats.posted, stats.issues, stats.activeDays],
  );

  const carousel = useCarousel(heroSlides.length, 4000);

  return (
    <SubpageScreen id="biometric-log">
      <PageShell
        eyebrow="Attendance · Biometric"
        title="Biometric Log"
        subtitle="Last 7 days from VTOP"
        onBack={onBack}
        syncedOps={["biometric"]}
        actions={<ReloadButton onClick={() => void fetchBiometric()} loading={loading} title="Refresh biometric log" />}
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatTile
            label="Total Punches"
            value={String(stats.total)}
            sub={`${stats.activeDays} day${stats.activeDays === 1 ? "" : "s"}`}
            tone="indigo"
          />
          <InsightCarousel
            slides={heroSlides}
            carousel={carousel}
            interactiveDots
            ariaLabel="Biometric punch summary"
          />
        </div>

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
            {filteredDays.map((day) => {
              const slots = getBiometricSlots(day.date, calendars);
              return (
                <div key={day.date} className="space-y-2.5">
                  <SectionHeader icon={CalendarDays} title={day.date} count={day.biometric.length} />
                  <ListShell>
                    {day.biometric.map((punch, idx) => {
                      const { tone, dot } = classifyPunch(punch.status);
                      const subject = getBiometricSubject(punch, courses, slots);
                      return (
                        <div key={`${day.date}-${idx}`} className={LIST_ROW}>
                          <span className={`flex items-center gap-3 ${TEXT_BLOCK}`}>
                            <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                            <span className="min-w-0">
                              <span className="block font-bold text-sm text-text-heading truncate font-outfit leading-tight">
                                {punch.time}
                              </span>
                              <span className={`block text-xs font-medium mt-0.5 ${TONE_TEXT[tone]}`}>
                                {punch.status}
                              </span>
                            </span>
                          </span>

                          <span className="min-w-0 text-right shrink-0 max-w-[45%]">
                            {subject ? (
                              <span className="block text-xs font-semibold text-text-heading truncate">{subject}</span>
                            ) : null}
                            <span
                              className={
                                subject
                                  ? "block text-[11px] font-medium text-text-muted truncate"
                                  : "block text-xs font-semibold text-text-secondary truncate"
                              }
                            >
                              {punch.venue}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </ListShell>
                </div>
              );
            })}
          </div>
        )}
      </PageShell>
    </SubpageScreen>
  );
}
