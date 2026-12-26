"use client";

import type { Loan } from "@/lib/libraries/koha";
import BorrowedBooks from "./BorrowedBooks";
import { SettingBox, SettingLink } from "../header/settings/SettingBox";
import AccountScreen from "./AccountScreen";
import { LOANS_EVENT, libraryCheckedAt, savedLoans, signInToLibrary, signOutOfLibrary } from "@/lib/libraries/account";
import { plainErrorMessage } from "@/lib/plainError";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { User, Library, Receipt, RefreshCcw, Search } from "lucide-react";
import { runPageSync } from "@/lib/sync-engine/single-sync";
import { getTypedStorageItem, storage } from "@/lib/storage";
import BottomSheet from "../shared/BottomSheet";
import { IconButton, PageShell } from "../shared/primitives";
import CatalogSearch from "./CatalogSearch";
import DuesView from "./DuesView";
import { DEMO_DUES, demoLoans, DEMO_PATRON_PAGES } from "@/lib/libraries/demo";
import {
  computeDuesTotals,
  hasPatronData,
  type PatronPages,
  vtopDues,
  type LibraryDueResponse,
} from "@/lib/libraries/koha";
import { FOCUS_RING } from "@/lib/libraries/ui";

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

// ── main component ────────────────────────────────────────────────────
export default function LibrariesTab({ loginToVTOP, onBack }: LibrariesTabProps) {
  const [creds, setCreds] = useState<Creds | null>(null);
  const [screen, setScreen] = useState<Screen>("landing");
  const [refreshKey, setRefreshKey] = useState(0);

  // Catalog is a bottom sheet rather than a screen: it is a focused task, and
  // the sheet is portalled above the nav bar so no nav clearance is reserved.
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSeed, setCatalogSeed] = useState("");

  // Catalog facts surfaced on the landing
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState("");

  // Dues headline
  // Null until VTOP has told us, so the page never says "Clear" without knowing.
  const [dues, setDues] = useState<{ owed: number; late: number } | null>(null);

  // Patron account
  const [patronPages, setPatronPages] = useState<PatronPages | null>(null);
  const [patronInfo, setPatronInfo] = useState<Record<string, string> | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      setLoans(savedLoans());
      setCheckedAt(libraryCheckedAt());
    };
    window.addEventListener(LOANS_EVENT, read);
    return () => window.removeEventListener(LOANS_EVENT, read);
  }, []);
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

  // Cached patron snapshot so the landing has something to show before login
  useEffect(() => {
    if (isDemo) {
      setPatronPages(DEMO_PATRON_PAGES);
      setLoans(demoLoans());
      setCheckedAt(Date.now());
      return;
    }
    try {
      setLoans(savedLoans());
      setCheckedAt(libraryCheckedAt());
      const savedPages = getTypedStorageItem("koha_patron_pages");
      if (savedPages) setPatronPages(savedPages);
      const savedCard = getTypedStorageItem("koha_card");
      if (savedCard) setCard(savedCard);
      const savedPass = getTypedStorageItem("koha_password");
      if (savedPass) setPassword(savedPass);
    } catch {}
  }, [isDemo]);

  const login = useCallback(async () => {
    if (!isDemo && (!card.trim() || !password.trim())) return;
    setLoginBusy(true);
    setLoginError(null);
    try {
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 300));
        setPatronPages(DEMO_PATRON_PAGES);
        setLoans(demoLoans());
        setCheckedAt(Date.now());
        setPatronInfo({
          name: "Demo Student",
          cardnumber: "22BCE1234",
          category: "Undergraduate",
          library: "Central Library",
        });
        setLoggedIn(true);
        return;
      }

      const account = await signInToLibrary({ card: card.trim(), password });
      setPatronPages(account.pages);
      setPatronInfo(account.info);
      setLoggedIn(true);
    } catch (e: any) {
      setLoginError(plainErrorMessage(e, "Could not reach the library system."));
    } finally {
      setLoginBusy(false);
    }
  }, [card, password, isDemo]);

  const logout = useCallback(() => {
    setLoggedIn(false);
    setPatronInfo(null);
    setPatronPages(null);
    setLoans(null);
    setLoginError(null);
    if (isDemo) return;
    signOutOfLibrary();
    setPassword("");
  }, [isDemo]);

  const openCatalog = useCallback(
    (reuseLastQuery = false) => {
      setCatalogSeed(reuseLastQuery ? catalogQuery : "");
      setCatalogOpen(true);
    },
    [catalogQuery],
  );

  // ── derived headline figures ───────────────────────────────────────
  const chargeTotals = useMemo(() => computeDuesTotals(patronPages?.charges), [patronPages]);
  const accountConnected = hasPatronData(patronPages);

  useEffect(() => {
    if (isDemo) setDues(vtopDues(DEMO_DUES));
    else setDues(vtopDues(storage.cache.get("library-due") as LibraryDueResponse | null));
  }, [isDemo, refreshKey]);
  const owes = !!dues && (dues.late > 0 || dues.owed > 0);

  const onCatalogSearched = useCallback((total: number, query: string) => {
    setCatalogTotal(total);
    setCatalogQuery(query);
  }, []);

  const reload = useCallback(() => {
    void (async () => {
      if (isDemo) {
        setRefreshKey((k) => k + 1);
        return;
      }
      // Drop stale generic caches (as before), then refresh exactly this
      // screen's endpoint through the engine and nudge DuesView to re-read
      // the freshly written cache.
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
        await runPageSync({
          title: "Library Dues",
          steps: [{ op: "bulk", args: { only: ["library-due"] } }],
          doneLine: "Library dues reloaded successfully",
        });
      } catch {
        /* error already logged in the sheet */
      } finally {
        setRefreshKey((k) => k + 1);
      }
    })();
  }, [isDemo]);

  const duesValue = !dues ? undefined : owes ? `₹${dues.owed.toLocaleString("en-IN")}` : "Clear";
  const landing = (
    <div className="space-y-5">
      {loans?.length ? <BorrowedBooks loans={loans} /> : null}
      <SettingBox name="Library" icon={Library} tone="sky">
        <SettingLink
          icon={Search}
          tone="sky"
          title="Search books"
          hint={catalogTotal > 0 ? `Last search: ${catalogQuery}, ${catalogTotal} found` : "By title, author or ISBN"}
          onClick={() => openCatalog(catalogTotal > 0)}
        />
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
        <SettingLink
          icon={Receipt}
          tone={owes ? "red" : "amber"}
          title="Library dues"
          hint={dues?.late ? `${dues.late} late ${dues.late === 1 ? "book" : "books"}` : "Money owed, from VTOP"}
          value={duesValue}
          onClick={() => setScreen("dues")}
        />
      </SettingBox>
    </div>
  );

  // ── subpages ───────────────────────────────────────────────────────
  const accountSubpage = (
    <AccountScreen
      connected={loggedIn || accountConnected}
      name={patronInfo?.name ?? ""}
      card={patronInfo?.cardnumber || card}
      password={password}
      setCard={setCard}
      setPassword={setPassword}
      busy={loginBusy}
      error={loginError}
      loans={loans}
      pages={patronPages}
      checkedAt={checkedAt}
      onLogin={() => void login()}
      onLogout={logout}
    />
  );

  const subpage =
    screen === "account" ? (
      accountSubpage
    ) : (
      <DuesView creds={creds} isDemo={isDemo} refreshKey={refreshKey} onTotals={setDues} />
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

  return (
    <PageShell
      syncedOps={["bulk"]}
      eyebrow="Campus"
      title={screen === "account" ? "Library account" : screen === "dues" ? "Library dues" : "Libraries"}
      onBack={() => (screen === "landing" ? onBack?.() : setScreen("landing"))}
      actions={
        <IconButton onClick={reload} title="Reload library data" className={`relative hit-expand ${FOCUS_RING}`}>
          <RefreshCcw className="w-4 h-4" />
        </IconButton>
      }
    >
      {screen === "landing" ? landing : subpage}
      <AnimatePresence>{catalogOpen && catalogSheet}</AnimatePresence>
    </PageShell>
  );
}
