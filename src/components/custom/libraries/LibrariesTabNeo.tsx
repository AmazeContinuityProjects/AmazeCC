"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Library,
  Loader2,
  LogOut,
  Receipt,
  RefreshCcw,
  Search,
  User,
} from "lucide-react";
import { runPageSync } from "@/lib/sync-engine/single-sync";
import { getTypedStorageItem } from "@/lib/storage";
import BottomSheet from "../shared/BottomSheet";
import { IconButton, PageShell, SectionHeader } from "../shared/primitives";
import { SettingBox, SettingLink } from "../header/settings/SettingBox";
import CatalogSearch from "./CatalogSearch";
import DuesView from "./DuesView";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";
import { DEMO_PATRON_PAGES } from "@/lib/libraries/demo";
import {
  computeDuesTotals,
  hasPatronData,
  num,
  stripCheckinPrefix,
  stripKohaSuffix,
  stripSearchPrefix,
  type PatronPage,
  type PatronPages,
} from "@/lib/libraries/koha";
import {
  BADGE_MD,
  BADGE_SM,
  CHIP,
  EMPTY_STATE,
  FIELD_INPUT,
  FOCUS_RING,
  LIST_ROW,
  LIST_SHELL,
  SPINNER_ICON,
  TEXT_CAPTION,
  TEXT_BLOCK,
  TILE,
  TONE_BADGE,
  TONE_ICON_TILE,
  TONE_TEXT,
} from "@/lib/libraries/ui";

interface Creds {
  cookies: string[];
  authorizedID: string;
  csrf: string;
}

interface LibrariesTabProps {
  loginToVTOP: () => Promise<Creds>;
  onBack?: () => void;
}

type Screen = "landing" | "account" | "dues";

// ── shared bits ───────────────────────────────────────────────────────
function countRows(page?: PatronPage): number {
  return (page?.tables || []).reduce((s, t) => s + (t.rows?.length || 0), 0);
}

function cell(row: unknown[], headers: string[], label: string): string {
  const i = headers.indexOf(label);
  return i >= 0 ? String(row?.[i] ?? "") : "";
}

// ── patron sections (one implementation, used by the account subpage) ──
function PatronSections({ pages }: { pages: PatronPages }) {
  const sections: { key: string; label: string; icon: React.ElementType; tone: string }[] = [
    { key: "charges", label: "Charges & dues", icon: Receipt, tone: "red" },
    { key: "checkouts", label: "Checkout history", icon: BookOpen, tone: "sky" },
    { key: "history", label: "Search history", icon: Search, tone: "violet" },
  ];

  return (
    <div className="space-y-4">
      {sections.map((s) => {
        const page = pages?.[s.key];
        if (!page) return null;
        const rows = countRows(page);
        const Icon = s.icon;
        const isEmpty = (page.tables?.length || 0) === 0 && (page.alerts?.length || 0) === 0;

        return (
          <div key={s.key} className="space-y-2">
            <SectionHeader
              icon={Icon}
              title={page.title || s.label}
              count={rows}
              right={
                rows > 0 ? (
                  <span className={`${BADGE_MD} ${TONE_BADGE[s.tone]}`}>
                    {rows} item{rows === 1 ? "" : "s"}
                  </span>
                ) : undefined
              }
            />

            {(page.alerts || []).length > 0 && (
              <div className="space-y-1.5">
                {(page.alerts || []).map((a, i) => (
                  <p
                    key={i}
                    className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-start gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    {a}
                  </p>
                ))}
              </div>
            )}

            {isEmpty ? (
              <div className={EMPTY_STATE}>
                <p className="text-xs font-bold text-text-muted">Nothing in {s.label.toLowerCase()} yet</p>
              </div>
            ) : (
              (page.tables || [])
                .filter((t) => (t.rows?.length || 0) > 0)
                .map((table, ti) => {
                  const headers = table.headers || [];
                  return (
                    <div key={ti} className={LIST_SHELL}>
                      {table.caption && (
                        <p className="px-4 pt-3 text-xs font-bold uppercase tracking-wider text-text-muted">
                          {table.caption}
                        </p>
                      )}

                      {(table.rows || []).map((row, ri) => {
                        if (s.key === "charges") {
                          const type = cell(row, headers, "Type");
                          const desc = cell(row, headers, "Description");
                          const amount = cell(row, headers, "Amount");
                          const outstanding = cell(row, headers, "Amount outstanding");
                          const created = cell(row, headers, "Created");
                          const updated = cell(row, headers, "Updated");
                          const isFine = type.toLowerCase().includes("fine");
                          const paid = num(outstanding) === 0 && outstanding !== "";
                          return (
                            <div key={ri} className={LIST_ROW}>
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isFine ? "bg-red-500" : "bg-emerald-500"
                                }`}
                              />
                              <div className={TEXT_BLOCK}>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`${BADGE_SM} border ${isFine ? TONE_BADGE.red : TONE_BADGE.emerald}`}
                                  >
                                    {type || "Charge"}
                                  </span>
                                  {paid && <span className={`${BADGE_SM} border ${TONE_BADGE.emerald}`}>Paid</span>}
                                </div>
                                {desc && <p className="text-xs font-bold text-text-primary mt-1 truncate">{desc}</p>}
                                {(created || updated) && (
                                  <p className="text-xs text-text-muted font-medium mt-0.5">
                                    {[created, updated !== created ? `updated ${updated}` : ""]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                {amount && (
                                  <p
                                    className={`tabular-nums text-sm font-black font-outfit leading-tight ${
                                      isFine && !paid ? TONE_TEXT.red : TONE_TEXT.emerald
                                    }`}
                                  >
                                    ₹{num(amount).toFixed(2)}
                                  </p>
                                )}
                                {!paid && outstanding && (
                                  <p className="tabular-nums text-xs font-bold text-red-500 dark:text-red-400">
                                    ₹{num(outstanding).toFixed(2)} due
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        }

                        if (s.key === "checkouts") {
                          const title = stripKohaSuffix(cell(row, headers, "Title")) || "Untitled";
                          const author = cell(row, headers, "Author");
                          const callNumber = cell(row, headers, "Call number").replace(/^Call number:\s*/i, "");
                          const itemType = cell(row, headers, "Item type").replace(/^Item type:\s*/i, "");
                          const rawDate = cell(row, headers, "Date") || cell(row, headers, "Due");
                          const returned = rawDate.includes("Check-in") ? stripCheckinPrefix(rawDate) : "";
                          return (
                            <div key={ri} className={LIST_ROW}>
                              <span
                                className={`w-9 h-12 rounded-xl flex items-center justify-center shrink-0 border ${TONE_ICON_TILE.zinc}`}
                              >
                                <BookOpen className="w-4 h-4" />
                              </span>
                              <div className={TEXT_BLOCK}>
                                <p className="text-sm font-bold text-text-heading truncate font-outfit leading-tight">
                                  {title}
                                </p>
                                {author && <p className={`${TEXT_CAPTION} font-medium mt-0.5 truncate`}>by {author}</p>}
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  {callNumber && <span className={`${CHIP} font-mono`}>{callNumber}</span>}
                                  {itemType && <span className={CHIP}>{itemType}</span>}
                                  {returned && (
                                    <span className="text-xs font-bold text-text-muted">Returned {returned}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        const query = stripSearchPrefix(cell(row, headers, "Search"));
                        const results = cell(row, headers, "Results");
                        const date = cell(row, headers, "Date");
                        const n = parseInt(results, 10);
                        return (
                          <div key={ri} className={LIST_ROW}>
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${TONE_ICON_TILE.zinc}`}
                            >
                              <Search className="w-4 h-4" />
                            </span>
                            <div className={TEXT_BLOCK}>
                              <p className="text-sm font-bold text-text-heading truncate font-outfit leading-tight">
                                {query || "Unknown search"}
                              </p>
                              {date && <p className={`${TEXT_CAPTION} font-medium mt-0.5 truncate`}>{date}</p>}
                            </div>
                            {results && (
                              <span
                                className={`${BADGE_MD} shrink-0 ${
                                  n > 100 ? TONE_BADGE.amber : n > 0 ? TONE_BADGE.sky : TONE_BADGE.zinc
                                }`}
                              >
                                {results}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function LibrariesTabNeo({ loginToVTOP, onBack }: LibrariesTabProps) {
  const [creds, setCreds] = useState<Creds | null>(null);
  const [screen, setScreen] = useState<Screen>("landing");
  const [refreshKey, setRefreshKey] = useState(0);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSeed, setCatalogSeed] = useState("");
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [duesOutstanding, setDuesOutstanding] = useState(0);
  const [duesOverdue, setDuesOverdue] = useState(0);
  const [patronPages, setPatronPages] = useState<PatronPages | null>(null);
  const [patronInfo, setPatronInfo] = useState<Record<string, string> | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [card, setCard] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    loginToVTOP()
      .then(setCreds)
      .catch(() => {});
  }, [loginToVTOP]);

  const isDemo = creds?.authorizedID === "DEMO123";
  const librariesScreen = useResolvedScreen("libraries");
  const catalogEnabled = librariesScreen?.enabledFeatures.includes("catalog-search") ?? true;
  const duesEnabled = librariesScreen?.enabledFeatures.includes("dues") ?? true;

  useEffect(() => {
    if (isDemo) {
      setPatronPages(DEMO_PATRON_PAGES);
      return;
    }
    try {
      const savedPages = getTypedStorageItem("koha_patron_pages");
      if (savedPages) setPatronPages(savedPages);
      const savedCard = getTypedStorageItem("koha_card");
      if (savedCard) setCard(savedCard);
      const savedPass = getTypedStorageItem("koha_password");
      if (savedPass) setPassword(savedPass);
    } catch {}
  }, [isDemo]);

  const login = useCallback(async () => {
    if (!card.trim() || !password.trim()) return;
    setLoginBusy(true);
    setLoginError(null);
    try {
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 300));
        setPatronPages(DEMO_PATRON_PAGES);
        setPatronInfo({
          name: "Demo Student",
          cardnumber: "22BCE1234",
          category: "Undergraduate",
          library: "Central Library",
        });
        setLoggedIn(true);
        return;
      }
      // /api/koha/** was retired to match Hono; there is no server-side Koha
      // integration to log into any more.
      setLoginError("Library integration is no longer available.");
      return;
    } catch (e: unknown) {
      setLoginError(e instanceof Error ? e.message : "Could not reach the library system");
    } finally {
      setLoginBusy(false);
    }
  }, [card, password, isDemo]);

  const logout = useCallback(() => {
    setLoggedIn(false);
    setPatronInfo(null);
    setPatronPages(null);
  }, []);

  const openCatalog = useCallback(
    (reuseLastQuery = false) => {
      if (!catalogEnabled) return;
      setCatalogSeed(reuseLastQuery ? catalogQuery : "");
      setCatalogOpen(true);
    },
    [catalogQuery, catalogEnabled],
  );

  const chargeTotals = useMemo(() => computeDuesTotals(patronPages?.charges), [patronPages]);
  const accountConnected = hasPatronData(patronPages);

  const onCatalogSearched = useCallback((total: number, query: string) => {
    setCatalogTotal(total);
    setCatalogQuery(query);
  }, []);

  const onDuesTotals = useCallback((outstanding: number, overdue: number) => {
    setDuesOutstanding(outstanding);
    setDuesOverdue(overdue);
  }, []);

  const reload = useCallback(() => {
    void (async () => {
      if (isDemo) {
        setRefreshKey((k) => k + 1);
        return;
      }
      try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.startsWith("cache_") || k.startsWith("uni_cc_generic_"))) keys.push(k);
        }
        for (const k of keys) {
          try {
            localStorage.removeItem(k);
          } catch {}
        }
      } catch {}
      try {
        if (duesEnabled) {
          await runPageSync({
            title: "Library Dues",
            steps: [{ op: "bulk", args: { only: ["library-due"] } }],
            doneLine: "Library dues reloaded successfully",
          });
        }
      } catch {
        /* error already logged in the sheet */
      } finally {
        setRefreshKey((k) => k + 1);
      }
    })();
  }, [isDemo, duesEnabled]);

  const landing = (
    <div className="space-y-5">
      <SettingBox name="Library" icon={Library} tone="sky">
        {catalogEnabled ? (
          <SettingLink
            icon={Search}
            tone="sky"
            title="Search books"
            hint={catalogTotal > 0 ? `Last search: ${catalogQuery}, ${catalogTotal} found` : "By title, author or ISBN"}
            onClick={() => openCatalog(catalogTotal > 0)}
          />
        ) : null}
        <SettingLink
          icon={User}
          tone="emerald"
          title="Your account"
          hint={
            loggedIn || accountConnected
              ? "Charges, past books and searches"
              : "Sign in to see your books and due dates"
          }
          value={
            chargeTotals.outstanding > 0 ? `₹${chargeTotals.outstanding.toLocaleString("en-IN")} to pay` : undefined
          }
          onClick={() => setScreen("account")}
        />
        {duesEnabled ? (
          <SettingLink
            icon={Receipt}
            tone={duesOverdue > 0 ? "red" : "amber"}
            title="Library dues"
            hint={
              duesOverdue ? `${duesOverdue} overdue ${duesOverdue === 1 ? "book" : "books"}` : "Money owed, from VTOP"
            }
            value={duesOverdue > 0 ? `₹${duesOutstanding.toLocaleString("en-IN")}` : "Clear"}
            onClick={() => setScreen("dues")}
          />
        ) : null}
      </SettingBox>
      <p className="text-pretty px-1 -mt-3 text-xs leading-relaxed text-text-muted font-medium">
        Library keys, scanning and book recommendations are not supported.
      </p>
    </div>
  );

  const accountSubpage =
    loggedIn || accountConnected ? (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border-2 border-border-ink bg-surface-secondary text-text-muted">
              <User className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-bold text-sm text-text-heading truncate font-outfit leading-tight">
                {patronInfo?.name || "Library account"}
              </p>
              <p className={`${TEXT_CAPTION} font-medium truncate`}>
                {patronInfo?.cardnumber || card || "Koha patron record"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-secondary text-text-muted hover:bg-surface-secondary/80 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </button>
        </div>
        {patronPages ? (
          <PatronSections pages={patronPages} />
        ) : (
          <div className={EMPTY_STATE}>
            <p className="text-xs font-bold text-text-muted">Nothing cached yet — log in to load your record.</p>
          </div>
        )}
      </div>
    ) : (
      <div className="space-y-3">
        <SectionHeader icon={Library} title="Sign in to Koha" />
        <div className={`${TILE} space-y-3`}>
          <p className={`${TEXT_CAPTION} font-medium`}>
            Use your library card and password to sign in here. You can save them on the Profile page later — this
            sign-in stays in AmazeCC when you return.
          </p>
          {loginError && (
            <p className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 text-xs font-bold">
              {loginError}
            </p>
          )}
          {loginBusy ? (
            <p className="flex items-center gap-2 text-xs font-bold text-text-muted">
              <Loader2 className={SPINNER_ICON} />
              Signing in…
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void login();
              }}
              className="space-y-2"
            >
              <input
                type="text"
                value={card}
                onChange={(e) => setCard(e.target.value)}
                placeholder="Card number"
                aria-label="Library card number"
                className={FIELD_INPUT}
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Library account password"
                className={FIELD_INPUT}
              />
              <button
                type="submit"
                disabled={!card.trim() || !password.trim()}
                className="w-full px-4 py-2.5 rounded-2xl bg-primary hover:brightness-110 disabled:opacity-50 text-primary-foreground text-xs font-black transition-colors cursor-pointer"
              >
                Log in
              </button>
            </form>
          )}
        </div>
      </div>
    );

  const subpage =
    screen === "account" ? (
      accountSubpage
    ) : (
      <div className="space-y-3">
        <SectionHeader
          icon={Receipt}
          title="Library dues"
          right={
            duesOverdue > 0 ? (
              <span className={`${BADGE_MD} ${TONE_BADGE.red}`}>{duesOverdue} overdue</span>
            ) : (
              <span className={`${BADGE_MD} ${TONE_BADGE.emerald}`}>
                <CheckCircle2 className="w-3 h-3 inline mr-1" />
                Clear
              </span>
            )
          }
        />
        <DuesView creds={creds} isDemo={isDemo} refreshKey={refreshKey} onTotals={onDuesTotals} />
      </div>
    );

  const catalogSheet = (
    <BottomSheet
      overlayId="library-catalog"
      maxWidth="max-w-2xl"
      avoidKeyboard
      contentClassName="pb-0"
      onClose={() => setCatalogOpen(false)}
    >
      <CatalogSearch variant="sheet" isDemo={isDemo} initialQuery={catalogSeed} onSearched={onCatalogSearched} />
    </BottomSheet>
  );

  const effectiveScreen = screen === "dues" && !duesEnabled ? "landing" : screen;

  return (
    <PageShell
      title={
        effectiveScreen === "account" ? "Library account" : effectiveScreen === "dues" ? "Library dues" : "Libraries"
      }
      onBack={() => (effectiveScreen === "landing" ? onBack?.() : setScreen("landing"))}
      actions={
        <IconButton onClick={reload} title="Reload library data" className={`relative hit-expand ${FOCUS_RING}`}>
          <RefreshCcw className="w-4 h-4" />
        </IconButton>
      }
    >
      {effectiveScreen === "landing" ? landing : subpage}
      <AnimatePresence>{catalogEnabled && catalogOpen && catalogSheet}</AnimatePresence>
    </PageShell>
  );
}
