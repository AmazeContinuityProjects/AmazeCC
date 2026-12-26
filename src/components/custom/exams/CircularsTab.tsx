"use client";
import { plainErrorMessage } from "@/lib/plainError";
import { useAtomValue } from "jotai";
import { demoModeAtom } from "@/store";
import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/lib/sync-engine";
import { runPageSync } from "@/lib/sync-engine/single-sync";
import { Skeleton } from "@amazecontinuityprojects/amazeui";
import BottomSheet from "../shared/BottomSheet";
import { AnimatePresence, m } from "framer-motion";
import { AlertTriangle, Bell, Calendar, ChevronRight, Download, FileText, RefreshCcw, Search, X } from "lucide-react";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import {
  IconButton,
  EmptyPanel,
  GhostButton,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  SelectField,
  ToneBadge,
} from "../shared/primitives";
import { LIST_ROW, MICRO_LABEL, TILE_CARD } from "@/lib/uiTokens";

interface Creds {
  cookies: string[];
  authorizedID: string;
  csrf: string;
}

interface CircularItem {
  id?: string | null;
  title?: string;
  name?: string;
  children?: CircularItem[];
}

interface CircularsTabProps {
  loginToVTOP: () => Promise<Creds>;
  onBack?: () => void;
  /** Used only as the back target when `onBack` is not supplied. */
  setActiveTab?: (tab: string) => void;
}

/** The demo has no VTOP session, so it shows samples instead of asking VTOP. */
const DEMO_CIRCULARS = {
  circulars: [
    {
      name: "Academics Office",
      children: [
        { id: "demo-1", title: "Course registration schedule.pdf [ 18-DEC-2026 ]" },
        { id: "demo-2", title: "Final assessment test guidelines.pdf [ 11-DEC-2026 ]" },
      ],
    },
    {
      name: "Student Welfare",
      children: [{ id: "demo-3", title: "Winter vacation hostel notice.pdf [ 18-DEC-2026 ]" }],
    },
    { name: "Library", children: [{ id: "demo-4", title: "Library timings during exams.pdf [ 04-DEC-2026 ]" }] },
  ] as CircularItem[],
};

const LS_KEY = "uni_cc_circulars";
const LS_SEEN_KEY = "uni_cc_circulars_seen";

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * The date VTOP puts in every circular title: `... .pdf [ 30-JUL-2026 ]`.
 * Returns null when the title carries no readable date.
 */
function parseCircularDate(title: string): Date | null {
  const match = title.match(/(\d{1,2})[-/\s]([A-Za-z]{3,})[-/\s](\d{4})/);
  if (!match) return null;
  const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
  if (month === undefined) return null;
  const day = Number(match[1]);
  const year = Number(match[3]);
  if (day < 1 || day > 31) return null;
  return new Date(year, month, day);
}

/** The title without the `[ date ]` tail and the `.pdf`, for a row heading. */
function cleanTitle(title: string): string {
  return title
    .replace(/\s*\[\s*\d{1,2}[-/\s][A-Za-z]{3,}[-/\s]\d{4}\s*\]\s*$/, "")
    .replace(/\.pdf$/i, "")
    .trim();
}

type Release = {
  id: string;
  title: string;
  clean: string;
  date: Date | null;
  path: string[];
};

/** Every file leaf in the tree, with the folder names that led to it. */
function flattenReleases(items: CircularItem[], path: string[] = []): Release[] {
  const out: Release[] = [];
  for (const item of items) {
    const label = (item.name ?? item.title ?? "").trim();
    if (item.id != null && item.title) {
      out.push({
        id: item.id,
        title: item.title,
        clean: cleanTitle(item.title) || item.title,
        date: parseCircularDate(item.title),
        path,
      });
    } else if (item.children?.length) {
      out.push(...flattenReleases(item.children, label ? [...path, label] : path));
    }
  }
  return out;
}

function flattenIds(items: CircularItem[]): string[] {
  const ids: string[] = [];
  for (const item of items) {
    if (item.id != null) ids.push(item.id);
    if (item.children) ids.push(...flattenIds(item.children));
  }
  return ids;
}

function collectByIds(items: CircularItem[], targetIds: Set<string>): CircularItem[] {
  const result: CircularItem[] = [];
  for (const item of items) {
    if (item.id && targetIds.has(item.id)) result.push(item);
    if (item.children) result.push(...collectByIds(item.children, targetIds));
  }
  return result;
}

const dateKeyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const dayLabel = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/**
 * One circular, as the compressed row the OD-hours list uses: icon well, title
 * + source, chevron. The download lives in the expanded detail so the row
 * itself stays one tap target.
 */
function ReleaseRow({ release, creds }: { release: Release; creds: Creds | null }) {
  const [expanded, setExpanded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const download = useCallback(async () => {
    if (downloading) return;
    if (!creds) {
      setDownloadError("Sign in to VTOP to download this circular.");
      return;
    }
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = (await api("circulars/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: { cookies: creds.cookies, authorizedID: creds.authorizedID, csrf: creds.csrf, circularId: release.id },
        parse: "raw",
      })) as Response;
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${release.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Circular download error:", err);
      setDownloadError("Couldn't download this circular. Check your connection and try again.");
    } finally {
      setDownloading(false);
    }
  }, [creds, downloading, release]);

  const source = release.path.join(" · ");

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`${LIST_ROW} cursor-pointer`}
        aria-expanded={expanded}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-border-ink bg-surface-secondary text-text-muted">
          <FileText className="h-4.5 w-4.5" />
        </span>
        <ListRowText title={release.clean} subtitle={source || "AmazeCC circulars"} titleTag="h4" />
        <ChevronRight
          className={`h-4 w-4 text-text-muted shrink-0 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border-ink">
              <p className="pt-2.5 text-xs font-medium text-text-muted break-words">{release.title}</p>
              {source ? (
                <p className="text-xs text-text-muted">
                  <span className="font-bold uppercase tracking-wider">From</span> {source}
                </p>
              ) : null}
              <GhostButton onClick={() => void download()} className="w-full justify-center py-2.5">
                <Download className="h-3.5 w-3.5" />
                <span>{downloading ? "Downloading…" : "Download PDF"}</span>
              </GhostButton>
              {downloadError ? (
                <p role="alert" className="text-xs font-medium text-danger-foreground">
                  {downloadError}
                </p>
              ) : null}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewCircularsModal({ circulars, onClose }: { circulars: CircularItem[]; onClose: () => void }) {
  return (
    <BottomSheet
      onClose={onClose}
      overlayId="new-circulars"
      maxWidth="max-w-lg"
      title="New Circulars"
      subtitle={`${circulars.length} new circular${circulars.length !== 1 ? "s" : ""} published`}
      icon={<Bell className="w-5 h-5" />}
      accent="bg-secondary border-border-ink text-secondary-foreground"
      closeLabel="Close circulars"
    >
      <div className="flex flex-col min-h-0 space-y-4">
        <div className="space-y-2">
          {circulars.map((c, i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-3.5 rounded-2xl bg-surface-secondary border-2 border-border-ink"
            >
              <FileText className="w-4 h-4 shrink-0 text-primary" />
              <span className="text-sm font-semibold text-text-primary">{c.title}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="min-h-11 px-6 rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press bg-primary hover:brightness-110 text-primary-foreground text-xs font-bold transition-all cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

export default function CircularsTab({ loginToVTOP, onBack, setActiveTab }: CircularsTabProps) {
  const demoMode = useAtomValue(demoModeAtom);
  const [creds, setCreds] = useState<Creds | null>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCirculars, setNewCirculars] = useState<CircularItem[]>([]);
  const [query, setQuery] = useState("");
  const [office, setOffice] = useState("all");

  // Shared ingest: seen-tracking + persistence for both the silent mount
  // fetch and the engine-backed refresh below.
  const ingestCirculars = (result: any) => {
    setData(result);

    const storedSeen = getTypedStorageItem(LS_SEEN_KEY) as string[] | string | null;
    const seenIds: string[] = Array.isArray(storedSeen)
      ? storedSeen
      : storedSeen && typeof storedSeen === "string"
        ? (() => {
            try {
              return JSON.parse(storedSeen);
            } catch {
              return [];
            }
          })()
        : [];
    const currentIds = flattenIds(result.circulars || []);
    const newIds = currentIds.filter((id) => !seenIds.includes(id));
    if (newIds.length > 0) {
      const newItems = collectByIds(result.circulars || [], new Set(newIds));
      if (newItems.length > 0) setNewCirculars(newItems);
    }

    setTypedStorageItem(LS_SEEN_KEY, currentIds);
    setTypedStorageItem(LS_KEY, result);
  };

  // Header reload + error retry: exactly this screen's endpoint through the
  // engine — session opens, progress hits 100, sheet closes.
  const refreshCirculars = async () => {
    if (demoMode) return;
    setError(null);
    setLoading(true);
    try {
      const res = await runPageSync<any>({
        title: "Circulars",
        steps: [{ op: "circulars", apply: ingestCirculars }],
        doneLine: "Circulars reloaded successfully",
      });
      if (!res) return;
    } catch (e: any) {
      setError(plainErrorMessage(e, "Could not reach VTOP."));
    } finally {
      setLoading(false);
    }
  };
  const fetchData = async (c: Creds, force = false) => {
    if (!force) {
      try {
        const cached = getTypedStorageItem(LS_KEY) as any;
        if (cached) {
          const parsed = typeof cached === "string" ? JSON.parse(cached) : cached;
          if (parsed && parsed.success !== false) {
            setData(parsed);
            setLoading(false);
            return;
          }
        }
      } catch {}
    }
    setLoading(true);
    setError(null);
    try {
      const { cookies, authorizedID, csrf } = c;
      const result = (await api("circulars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: { cookies, authorizedID, csrf },
      })) as any;
      if (result.success === false) setError(plainErrorMessage(result.error, "Could not load circulars. Try again."));
      else ingestCirculars(result);
    } catch (err: any) {
      setError(plainErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (demoMode) {
      setData(DEMO_CIRCULARS);
      setLoading(false);
      return;
    }
    // The `.catch` used to only clear `loading`, which left `creds` null — and
    // the guard below is `!creds || loading`, so a failed login pinned the
    // subpage on its skeleton forever with no way out. Record the failure and let
    // the error branch render.
    loginToVTOP()
      .then((c) => {
        setCreds(c);
        return fetchData(c);
      })
      .catch((e) => {
        console.error("Circulars fetch failed:", e);
        setError("Could not reach VTOP to load circulars. Check your connection and try again.");
        setLoading(false);
      });
  }, [demoMode]);

  const leave = onBack ?? (() => setActiveTab?.("calendar"));

  const circulars: CircularItem[] = data?.circulars || [];
  const releases = useMemo(() => flattenReleases(circulars), [circulars]);

  const offices = useMemo(() => {
    const names = new Set(releases.map((r) => r.path[0]).filter(Boolean));
    return [...names].sort();
  }, [releases]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return releases.filter((r) => {
      if (office !== "all" && r.path[0] !== office) return false;
      if (!q) return true;
      return `${r.clean} ${r.path.join(" ")}`.toLowerCase().includes(q);
    });
  }, [releases, office, query]);

  /** The release timeline: one group per published date, newest first. */
  const byDate = useMemo(() => {
    const groups = new Map<string, { date: Date | null; items: Release[] }>();
    for (const release of filtered) {
      const key = release.date ? dateKeyOf(release.date) : "undated";
      const group = groups.get(key) ?? { date: release.date, items: [] };
      group.items.push(release);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity));
  }, [filtered]);

  const shell = {
    eyebrow: "Academics · Circulars",
    title: "Circulars",
    subtitle: "Every circular VTOP has published, newest first",
    onBack: leave,
  };

  const reloadAction = (
    <IconButton
      onClick={() => {
        void refreshCirculars();
      }}
      title="Reload circulars"
    >
      <RefreshCcw className="w-4 h-4" />
    </IconButton>
  );

  if ((!creds && !data) || loading) {
    return (
      <PageShell {...shell} actions={reloadAction}>
        {error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <AlertTriangle className="h-9 w-9 text-warning-foreground" />
            <p className="text-sm font-semibold text-text-primary">Could not load circulars</p>
            <p className="text-xs text-text-muted max-w-xs">{error}</p>
            <GhostButton onClick={() => void refreshCirculars()}>Try again</GhostButton>
          </div>
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-8 w-48 rounded-lg" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        )}
      </PageShell>
    );
  }

  return (
    <PageShell {...shell} actions={reloadAction}>
      <AnimatePresence>
        {newCirculars.length > 0 && <NewCircularsModal circulars={newCirculars} onClose={() => setNewCirculars([])} />}
      </AnimatePresence>

      {error && (
        <div className="rounded-[12px] border-2 border-border-ink bg-danger-surface p-4 text-sm text-danger-foreground">
          <p>{error}</p>
          {releases.length === 0 ? (
            <GhostButton onClick={() => void refreshCirculars()} className="mt-3">
              Try again
            </GhostButton>
          ) : null}
        </div>
      )}

      {releases.length === 0 ? (
        error ? null : (
          <EmptyPanel
            icon={<FileText className="w-7 h-7" />}
            title="No circulars yet"
            description="Circulars published by the university will appear here once your data syncs from VTOP."
          />
        )
      ) : (
        <div className="space-y-4">
          {/* Search + source filter: the list is long, and the one thing a
              reader arrives with is a name or an office. */}
          <div className={`${TILE_CARD} space-y-3`}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search circulars"
                aria-label="Search circulars"
                className="min-h-11 w-full rounded-[10px] border-2 border-border-ink bg-surface pl-9 pr-10 text-sm font-medium text-text-heading placeholder:text-text-muted"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 hit-expand p-1 text-text-muted hover:text-text-primary"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className={`shrink-0 ${MICRO_LABEL}`}>Office</span>
              <div className="min-w-0 flex-1">
                <SelectField
                  value={office}
                  onChange={setOffice}
                  options={[{ value: "all", label: "All offices" }, ...offices.map((o) => ({ value: o, label: o }))]}
                />
              </div>
            </div>
          </div>

          <SectionHeader icon={Calendar} title="Releases" count={filtered.length} />

          {byDate.length === 0 ? (
            <EmptyPanel
              icon={<Search className="w-7 h-7" />}
              title="No circulars match"
              description={
                query ? `Nothing matches "${query}". Try a different word.` : "This office has no circulars."
              }
            />
          ) : (
            <div className="space-y-5">
              {byDate.map((group) => (
                <section key={group.date ? dateKeyOf(group.date) : "undated"} className="space-y-2">
                  <div className="flex items-center gap-2 px-1">
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      {group.date ? dayLabel(group.date) : "Undated"}
                    </h3>
                    <ToneBadge tone="zinc">{group.items.length}</ToneBadge>
                    <span className="h-px flex-1 bg-surface-tertiary" />
                  </div>
                  <ListShell>
                    {group.items.map((release) => (
                      <ReleaseRow key={`${release.id}-${release.title}`} release={release} creds={creds} />
                    ))}
                  </ListShell>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
