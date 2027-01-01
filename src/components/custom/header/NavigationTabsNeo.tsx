"use client";

/**
 * Neobrutalism-only desktop rail/sidebar, ported from Anas's simpler-app
 * `NavigationTabs.tsx` (76d7e3a6). Rendered only when
 * `useDesignSystemId() === "neobrutalism"`; classic and UniCC keep using the
 * original `<Sidebar>` JSX in NavigationTabs.tsx untouched.
 *
 * Composition (Anas): a single flat, Home-first menu from `getMenu()` —
 * no drill-in panels. The expanded sidebar shows Home, then Pinned (pins
 * not already listed in a group), then the groups with mono uppercase
 * labels. The collapsed rail uses icon-over-label buttons (RAIL_NAV),
 * Home first, then rail pins (excluding attendance/academics, which the
 * group buttons already represent), then one button per group whose
 * flyout anchors to the clicked button and clamps to the viewport.
 *
 * Differences from Anas, by design:
 * - Menu data comes from the parent, already filtered through
 *   `isNavEntryEnabled` (main-only feature gating) and `getPinLabel`;
 *   Anas read `getMenu`/`shownPins` directly, which bypasses that gating.
 * - The header/footer reuse main's existing `SidebarThemeControl` /
 *   `SidebarProfile` (Anas's `BrandLogo` / `SidebarThemeSwitch` are not
 *   in this tree), and the report-problem flow uses main's
 *   `openReportProblem` (feedback event + command palette).
 * - Anas-only extras not ported: deep-link `?tab=` handling, tablet
 *   overlay rail, theme-expanded flyout submenu, privacy-mode hiding,
 *   and the hint-after-first-switch. Main's equivalents stay in place.
 */

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState, type KeyboardEvent } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  useTheme,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarItem,
  SidebarProfile,
  SidebarThemeControl,
} from "@amazecontinuityprojects/amazeui";
import {
  Bug,
  Building,
  Calendar,
  ChevronRight,
  Command,
  ExternalLink,
  GraduationCap,
  Home,
  Key,
  Layers,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCcw,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import OptionPicker from "../shared/primitives/OptionPicker";
import { DEFAULT_SEMESTER_ID } from "@/store";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { animateThemeCircularExpansion } from "../ThemeToggle";
import { getMenu, getPinLabel, activateEntry, type ModuleEntry, type NavContext } from "@/lib/navigation/registry";
import config from "../../../../config.json";
import { isMacPlatform } from "@/lib/shortcuts";
import { useSetAtom } from "jotai";
import { feedbackModalCategoryAtom, isFeedbackModalOpenAtom } from "@/store/uiAtoms";

export type NeoNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  isActive: boolean;
  isExpandable?: boolean;
  isExternal?: boolean;
  onSelect: () => void;
};

export type NeoNavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NeoNavItem[];
};

export type NeoPinnedItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  isActive: boolean;
  onSelect: () => void;
};

type ProfileLike = {
  program?: string;
  branch?: string;
  batch?: string;
  image?: string;
  isHosteller?: boolean | null;
};
type SettingsLike = {
  currSemesterID?: string;
  CGPAHidden?: boolean;
  targetAttendance?: number | string;
  pinnedNavTabs?: string[];
};
type AttendanceLike = { percentage?: number; str?: string } | null | undefined;
type MarksLike = { cgpa?: { cgpa?: string | number } } | null | undefined;

type Props = {
  sidebarRef: React.RefObject<HTMLDivElement | null>;
  flyoutRef: React.RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  isSpinning: boolean;
  profileData: ProfileLike;
  unifiedIdentity: { programme?: string; photo?: string };
  settings: SettingsLike;
  setSettings: (updater: (prev: SettingsLike) => SettingsLike) => void;
  activeTab: string;
  activeSubTab: string;
  activeToolsSubTab: string | undefined;
  HostelActiveSubTab: string | undefined;
  activeProfileSubTab: string;
  attendancePercentage: AttendanceLike;
  marksData: MarksLike;
  totalODHours: number;
  credits: number | string;
  attendanceValue: string;
  profileName: string;
  initials: string;
  shouldDisplayGpa: boolean;
  shouldDisplayProfilePhoto: boolean;
  isOffline: boolean;
  handleSyncClick: () => void;
  handleReloadRequest: (semester?: string) => void;
  openCommandPalette: () => void;
  handleLogOutRequest: () => void;
  selectTab: (tab: string) => void;
  setActiveProfileSubTab: (v: string) => void;
  setGradesDisplayIsOpen: (v: boolean) => void;
  persistSidebarState: (nextCollapsed: boolean) => void;
  isScreenNavEnabled: (tabId: string) => boolean;
  registry: ModuleEntry[];
  navCtx: NavContext;
  setHostelActiveSubTab: (v: string) => void;
};

const SIDEBAR_ITEM_BRAND =
  "min-h-11 [@media(max-height:860px)]:min-h-9 [@media(max-height:860px)]:py-1 rounded-[10px] text-text-primary [&>div:first-child]:text-text-muted [&[data-active=true]>div:first-child]:text-highlight-foreground [&>div:first-child:empty]:hidden data-[active=true]:border-2 data-[active=true]:border-border-ink data-[active=true]:bg-highlight data-[active=true]:text-highlight-foreground data-[active=true]:shadow-brutal-sm [&[data-active=true]_svg]:text-highlight-foreground hover:bg-surface-hover";
const SIDEBAR_GROUP_LABEL_BRAND =
  "[@media(max-height:860px)]:mt-1 [@media(max-height:860px)]:mb-0 font-mono text-xs font-semibold tracking-[0.06em] text-text-muted";

const GROUP_ICON: Record<string, LucideIcon> = {
  attendance: Calendar,
  academics: GraduationCap,
  campus: Building,
  account: Settings,
};

const RAIL_BTN =
  "inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-sidebar-accent hover:text-text-primary cursor-pointer";
const RAIL_NAV =
  "flex w-14 min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-0 py-1.5 transition-colors duration-150";
const RAIL_LABEL = "max-w-full truncate text-[12px] font-semibold leading-tight tracking-tight";
const railLabel = (label: string) =>
  ({ Academics: "Acads", Attendance: "Attend" })[label as "Academics" | "Attendance"] ?? label;

export default memo(function NavigationTabsNeo(props: Props) {
  const {
    sidebarRef,
    flyoutRef,
    isOpen,
    isSpinning,
    profileData,
    unifiedIdentity,
    settings,
    setSettings,
    activeTab,
    activeSubTab,
    activeToolsSubTab,
    HostelActiveSubTab,
    activeProfileSubTab,
    attendancePercentage,
    marksData,
    totalODHours,
    credits,
    attendanceValue,
    profileName,
    initials,
    shouldDisplayGpa,
    shouldDisplayProfilePhoto,
    isOffline,
    handleSyncClick,
    handleReloadRequest,
    openCommandPalette,
    handleLogOutRequest,
    selectTab,
    setActiveProfileSubTab,
    setGradesDisplayIsOpen,
    persistSidebarState,
    isScreenNavEnabled,
    registry,
    navCtx,
    setHostelActiveSubTab,
  } = props;

  const { theme, setTheme } = useTheme();
  const [activeRailGroup, setActiveRailGroup] = useState<string | null>(null);
  const [railPopoverTop, setRailPopoverTop] = useState(48);
  const [isThemeExpanded, setIsThemeExpanded] = useState(false);
  const [shortcutHint, setShortcutHint] = useState("Ctrl K");
  useEffect(() => setShortcutHint(isMacPlatform() ? "⌘K" : "Ctrl K"), []);

  const setFeedbackOpen = useSetAtom(isFeedbackModalOpenAtom);
  const setFeedbackCategory = useSetAtom(feedbackModalCategoryAtom);
  const openReportProblem = useCallback(() => {
    setFeedbackCategory("bug");
    setFeedbackOpen(true);
  }, [setFeedbackCategory, setFeedbackOpen]);

  const handleThemeChange = useCallback(
    (selectedTheme: string, e?: React.MouseEvent<HTMLElement>) => {
      if (theme === selectedTheme) return;
      animateThemeCircularExpansion(e || null, selectedTheme, setTheme);
    },
    [theme, setTheme],
  );

  // Keep the matching drill-in panel open for section-level destinations.
  const handleNavKeyDown = useCallback((event: KeyboardEvent<HTMLElement>, action: () => void) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
      return;
    }
    if (event.key === "Escape") {
      setActiveRailGroup(null);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const buttons = Array.from(document.querySelectorAll<HTMLElement>("[data-sidebar-nav='true']"));
      const index = buttons.indexOf(event.currentTarget);
      const next = event.key === "ArrowDown" ? buttons[index + 1] : buttons[index - 1];
      next?.focus();
    }
  }, []);

  // The rail popover opens level with the button that opened it (it used to
  // sit at a fixed top-12, far from buttons lower in the rail; user report),
  // and is pulled up if it would run past the bottom of the window.
  const toggleRailPopover = useCallback(
    (groupId: string, anchor?: HTMLElement | null) => {
      if (anchor) {
        const sidebarTop = sidebarRef.current?.getBoundingClientRect().top ?? 0;
        setRailPopoverTop(Math.max(8, anchor.getBoundingClientRect().top - sidebarTop - 8));
      }
      setActiveRailGroup((current) => (current === groupId ? null : groupId));
    },
    [sidebarRef],
  );
  useLayoutEffect(() => {
    const el = flyoutRef.current;
    if (!activeRailGroup || !el) return;
    const sidebarTop = sidebarRef.current?.getBoundingClientRect().top ?? 0;
    const maxTop = window.innerHeight - sidebarTop - el.offsetHeight - 12;
    if (railPopoverTop > maxTop) setRailPopoverTop(Math.max(8, maxTop));
  }, [activeRailGroup, railPopoverTop, sidebarRef, flyoutRef]);

  // Handle clicking outside the rail popover in compact mode
  useEffect(() => {
    if (!activeRailGroup) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (sidebarRef.current?.contains(target) || flyoutRef.current?.contains(target)) return;
      setActiveRailGroup(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [activeRailGroup, sidebarRef, flyoutRef]);

  // Close rail popover if expanded state changes
  useEffect(() => {
    if (isOpen) setActiveRailGroup(null);
  }, [isOpen]);

  // Keep the current page's row in view: on short screens it could sit below
  // the fold with nothing selected in sight.
  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => {
      sidebarRef.current
        ?.querySelector<HTMLElement>('[data-sidebar-nav="true"][data-active="true"]')
        ?.scrollIntoView?.({ block: "nearest" });
    }, 350);
    return () => window.clearTimeout(t);
  }, [isOpen, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, sidebarRef]);

  const toNavItem = useCallback(
    (entry: ModuleEntry): NeoNavItem => {
      const t = entry.target;
      let isActive = "tab" in t && activeTab === t.tab;
      if (isActive && t.kind === "tabSub") {
        if (t.subtabKey === "tools") isActive = activeToolsSubTab === t.subtab;
        if (t.subtabKey === "academics")
          isActive =
            t.subtab === "courses-simplified"
              ? !["schedule", "marks-predictor"].includes(activeSubTab)
              : activeSubTab === t.subtab;
      }
      if (entry.id === "calendar") isActive ||= activeTab === "circulars";
      if (entry.id === "tools-attendance-predictor") isActive ||= activeTab === "predictor";
      if (entry.id === "tools-marks-predictor")
        isActive ||= activeTab === "tools" && activeToolsSubTab === "marks-predictor";
      return {
        id: entry.id,
        label: entry.label,
        icon: entry.icon,
        isActive,
        isExpandable: entry.isExpandable,
        isExternal: entry.target.kind === "external",
        onSelect: () => {
          if (entry.id === "profile") {
            selectTab("profile");
            setActiveProfileSubTab("settings");
            return;
          }
          activateEntry(entry, navCtx);
        },
      };
    },
    [activeTab, activeToolsSubTab, activeSubTab, navCtx, selectTab, setActiveProfileSubTab],
  );

  const homeItem = useMemo<NeoNavItem | null>(() => {
    const e = registry.find((x) => x.id === "home");
    return e ? toNavItem(e) : null;
  }, [registry, toNavItem]);

  // Groups from getMenu(), already gated by isScreenNavEnabled, so feature
  // decisions from main keep applying (Anas filtered only via shownFeatures).
  const groups = useMemo<NeoNavGroup[]>(
    () =>
      getMenu(navCtx)
        .map((group) => ({
          id: group.id,
          label: group.label,
          icon: GROUP_ICON[group.id] ?? Settings,
          items: group.items.filter((e) => isScreenNavEnabled(e.id)).map(toNavItem),
        }))
        .filter((group) => group.items.length > 0),
    [navCtx, toNavItem, isScreenNavEnabled],
  );

  const pinnedItems = useMemo(() => {
    const pinnedTabs = settings?.pinnedNavTabs ?? [];
    const tabData: Record<string, { label: string; icon: LucideIcon; isActive: boolean; onSelect: () => void }> = {
      attendance: {
        label: "Calendar",
        icon: Calendar,
        isActive:
          activeTab === "calendar" || activeTab === "od" || activeTab === "circulars" || activeTab === "predictor",
        onSelect: () => {
          selectTab("calendar");
        },
      },
      academics: {
        label: "Academics",
        icon: GraduationCap,
        isActive: activeTab === "academics",
        onSelect: () => {
          selectTab("academics");
        },
      },
      tools: {
        label: "Tools",
        icon: Layers,
        isActive: activeTab === "tools",
        onSelect: () => {
          selectTab("tools");
        },
      },
      hostel: {
        label: "Mess Menu",
        icon: Home,
        isActive: activeTab === "hostel",
        onSelect: () => {
          selectTab("hostel");
          setHostelActiveSubTab("mess");
        },
      },
      profile: {
        label: "Profile",
        icon: User,
        isActive: activeTab === "profile" && activeProfileSubTab !== "credentials",
        onSelect: () => {
          selectTab("profile");
        },
      },
      credentials: {
        label: "Credentials",
        icon: Key,
        isActive: activeTab === "profile" && activeProfileSubTab === "credentials",
        onSelect: () => {
          selectTab("profile");
          setActiveProfileSubTab("credentials");
        },
      },
    };
    return pinnedTabs
      .filter((id: string) => Boolean(tabData[id]) && isScreenNavEnabled(id))
      .map((id: string) => ({ ...tabData[id], id, label: getPinLabel(id) }));
  }, [
    settings?.pinnedNavTabs,
    activeTab,
    activeProfileSubTab,
    selectTab,
    setActiveProfileSubTab,
    setHostelActiveSubTab,
    isScreenNavEnabled,
  ]);

  // The open sidebar lists every group, so a pin that is already a row in one
  // of them would show twice ("Academics" under Pinned and under Study).
  // Pinned there only carries pins that are not listed below.
  const listedPinIds = new Set(
    groups.flatMap((g) =>
      g.items.map((it) => {
        const entry = registry.find((e) => e.id === it.id);
        return entry?.pinId ?? entry?.id ?? it.id;
      }),
    ),
  );
  const expandedPinnedItems = pinnedItems.filter((item) => !listedPinIds.has(item.id));
  // The rail has a button for each group, so these two pins would repeat them.
  const railPinnedItems = pinnedItems.filter((item) => item.id !== "attendance" && item.id !== "academics");

  const navButtonBase =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info";
  const sidebarActiveStyles =
    "bg-highlight text-highlight-foreground border-2 border-border-ink font-semibold shadow-brutal-sm";
  const railActiveStyles = "bg-highlight text-highlight-foreground border-2 border-border-ink shadow-brutal-sm";

  return (
    <Sidebar
      ref={sidebarRef}
      data-sidebar-root="true"
      data-privacy-zone="sidebar"
      aria-label="Primary navigation"
      className="brand-sidebar top-0 left-0 h-[100dvh] rounded-none border-0 border-r-2 border-border-ink shadow-none !duration-200 motion-reduce:!duration-0"
      isOpen={isOpen}
      onOpenChange={(val) => persistSidebarState(!val)}
    >
      {/* Sidebar Header */}
      <SidebarHeader className="border-b-2 border-border-ink [@media(max-height:860px)]:pb-3 [@media(max-height:860px)]:pt-3">
        <div className={`flex items-center ${isOpen ? "justify-between w-full" : "justify-center w-full"}`}>
          <div className={`flex items-center min-w-0 overflow-hidden ${isOpen ? "gap-2.5" : "justify-center"}`}>
            <span className="group/logo inline-flex min-w-0 items-center gap-2.5">
              <span className="relative inline-flex shrink-0">
                <span
                  role="img"
                  aria-label="AmazeCC"
                  className={`logo-mark relative inline-block shrink-0 brand-logo-mark ${isOpen ? "h-8 w-8" : "h-7 w-7"} rounded-[22%] shadow-brutal-sm`}
                >
                  <img
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    className="logo-layer logo-tile absolute inset-0 h-full w-full select-none"
                    src="/brand/anim/tile.png"
                  />
                  <img
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    className="logo-layer logo-page-l absolute inset-0 h-full w-full select-none"
                    src="/brand/anim/page-l.png"
                  />
                  <img
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    className="logo-layer logo-page-r absolute inset-0 h-full w-full select-none"
                    src="/brand/anim/page-r.png"
                  />
                  <img
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    className="logo-layer logo-a absolute inset-0 h-full w-full select-none"
                    src="/brand/anim/a.png"
                  />
                  <img
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    className="logo-layer logo-star absolute inset-0 h-full w-full select-none"
                    src="/brand/anim/star.png"
                  />
                </span>
              </span>
              {isOpen && (
                <span className="min-w-0 leading-none">
                  <span className="flex items-center font-display font-bold tracking-tight text-base text-cream">
                    Amaze
                    <span className="ml-0.5 rounded-[5px] border-2 border-border-ink bg-ochre px-1 text-obsidian">
                      CC
                    </span>
                  </span>
                </span>
              )}
            </span>
          </div>
          {isOpen && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={openReportProblem}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
                title="Report a problem (with a screenshot)"
                aria-label="Report a problem"
              >
                <Bug className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                onClick={() => persistSidebarState(isOpen)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <AnimatePresence initial={false} mode="wait">
          {isOpen ? (
            <m.div
              key="header-expanded"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.1 }}
              className="overflow-hidden space-y-3"
            >
              <div className="mt-3 space-y-2.5">
                <div className="flex items-stretch gap-2">
                  <div role="group" aria-label="Current semester" className="flex min-w-0 flex-1">
                    <OptionPicker
                      value={settings.currSemesterID || DEFAULT_SEMESTER_ID}
                      onChange={(val) => {
                        handleReloadRequest(val);
                      }}
                      options={[...config.semesterIDs].reverse().map((semId: string) => ({
                        value: semId,
                        label: formatSemesterName(semId),
                      }))}
                      searchable={false}
                      className="w-full [&>button:first-child]:h-10 [&>button:first-child]:w-full [&>button:first-child]:justify-between [&>button:first-child]:px-3 [&>button:first-child]:rounded-[10px] [&>button:first-child]:border-2 [&>button:first-child]:border-border-ink [&>button:first-child]:bg-surface [&>button:first-child]:shadow-brutal-sm [&>button:first-child_span]:text-sm [&>button:first-child_span]:font-semibold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncClick}
                    className={`inline-flex min-h-10 w-11 shrink-0 items-center justify-center rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press cursor-pointer ${
                      isOffline ? "bg-highlight text-highlight-foreground" : "bg-surface text-text-primary"
                    }`}
                    title={
                      isOffline ? "You're offline — tap for details" : isSpinning ? "Syncing…" : "Sync data from VTOP"
                    }
                    aria-label={
                      isOffline ? "Offline — tap for details" : isSpinning ? "Syncing" : "Sync data from VTOP"
                    }
                    aria-live="polite"
                  >
                    <RefreshCcw className={`h-4.5 w-4.5 ${isSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
                  </button>
                </div>
                <div
                  className={`grid gap-1.5 ${shouldDisplayGpa ? "grid-cols-2" : "grid-flow-col auto-cols-fr"} ${
                    activeTab === "home" ? "hidden" : ""
                  }`}
                >
                  {shouldDisplayGpa && (
                    <button
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, CGPAHidden: !prev.CGPAHidden }));
                      }}
                      className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden rounded-[8px] bg-surface-secondary px-2 py-1.5 text-left cursor-pointer transition-colors hover:bg-surface-hover"
                      title="Click to show/hide CGPA"
                    >
                      <span className="font-label text-xs font-semibold text-text-muted">CGPA</span>
                      <span
                        data-private
                        className={`font-display text-base font-bold leading-none text-text-heading transition-all duration-300 ${settings.CGPAHidden ? "blur-[4.5px] select-none" : ""}`}
                      >
                        {marksData?.cgpa?.cgpa || "-"}
                      </span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      selectTab("predictor");
                    }}
                    className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden rounded-[8px] bg-surface-secondary px-2 py-1.5 text-left cursor-pointer transition-colors hover:bg-surface-hover"
                    title="Open attendance predictor"
                  >
                    <span className="font-label text-xs font-semibold text-text-muted">Attend</span>
                    {(() => {
                      const target = Number(settings?.targetAttendance) || 75;
                      const below = attendancePercentage?.percentage < target;
                      return (
                        <span
                          data-private
                          className={`inline-flex max-w-full items-baseline gap-1 font-display font-bold leading-none tabular-nums ${String(attendanceValue).length > 6 ? "text-[13px]" : "text-base"} ${below ? "text-danger-foreground" : "text-text-heading"}`}
                          title={below ? `Below your ${target}% target` : `At or above your ${target}% target`}
                        >
                          {attendanceValue}
                          {below ? (
                            <span aria-hidden="true" className="font-label text-xs font-semibold">
                              Low
                            </span>
                          ) : null}
                          <span className="sr-only">{below ? `, below your ${target}% target` : ", on track"}</span>
                        </span>
                      );
                    })()}
                  </button>
                  <button
                    onClick={() => setGradesDisplayIsOpen(true)}
                    className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden rounded-[8px] bg-surface-secondary px-2 py-1.5 text-left cursor-pointer transition-colors hover:bg-surface-hover"
                    title="Click to view credits & grades details"
                  >
                    <span className="font-label text-xs font-semibold text-text-muted">Credits</span>
                    <span data-private className="font-display text-base font-bold leading-none text-text-heading">
                      {credits}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      selectTab("od");
                    }}
                    className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden rounded-[8px] bg-surface-secondary px-2 py-1.5 text-left cursor-pointer transition-colors hover:bg-surface-hover"
                    title="Click to view OD tracker details"
                  >
                    <span className="font-label text-xs font-semibold text-text-muted">OD hrs</span>
                    <span className="font-display text-base font-bold leading-none text-text-heading">
                      {totalODHours}
                      <span className="font-mono text-xs font-semibold text-text-muted">/40</span>
                    </span>
                  </button>
                </div>
              </div>
              <div className={`flex items-stretch gap-2 ${activeTab === "home" ? "hidden" : ""}`}>
                <button
                  data-sidebar-nav="true"
                  onClick={openCommandPalette}
                  onKeyDown={(event) => handleNavKeyDown(event, openCommandPalette)}
                  className={`group flex min-w-0 flex-1 min-h-10 items-center gap-2 rounded-[10px] border border-border-muted bg-secondary/25 px-3 py-1.5 text-left text-sm text-text-muted transition-colors hover:bg-surface-secondary ${navButtonBase}`}
                  aria-label="Open command palette"
                >
                  <Command className="h-4 w-4 shrink-0 text-sidebar-foreground transition-colors group-hover:text-sidebar-foreground" />
                  <span className="flex-1 truncate transition-colors group-hover:text-sidebar-foreground">Search</span>
                  <kbd className="rounded-[6px] border border-border-muted bg-surface-secondary px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                    {shortcutHint}
                  </kbd>
                </button>
              </div>
            </m.div>
          ) : (
            <m.div
              key="header-collapsed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="mt-3 flex flex-col items-center gap-1 w-full"
            >
              <button
                type="button"
                onClick={() => persistSidebarState(isOpen)}
                className={RAIL_BTN}
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleSyncClick}
                className={`${RAIL_BTN} ${isOffline ? "!bg-highlight !text-highlight-foreground" : ""}`}
                title={isOffline ? "You're offline — tap for details" : "Sync data from VTOP"}
                aria-label={isOffline ? "Offline — tap for details" : "Sync data from VTOP"}
              >
                <RefreshCcw className={`h-4.5 w-4.5 ${isSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={openCommandPalette}
                className={RAIL_BTN}
                title="Search anything (Ctrl+K)"
                aria-label="Search anything"
              >
                <Command className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={openReportProblem}
                className={RAIL_BTN}
                title="Report a problem (with a screenshot)"
                aria-label="Report a problem"
              >
                <Bug className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </m.div>
          )}
        </AnimatePresence>
      </SidebarHeader>

      {isOpen ? (
        <SidebarContent className="[@media(max-height:860px)]:py-2">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key="primary"
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              <div className="space-y-3">
                {homeItem && (
                  <SidebarItem
                    icon={<homeItem.icon className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />}
                    label={homeItem.label}
                    isActive={homeItem.isActive}
                    aria-current={homeItem.isActive ? "page" : undefined}
                    data-sidebar-nav="true"
                    className={SIDEBAR_ITEM_BRAND}
                    onClick={homeItem.onSelect}
                    onKeyDown={(event) => handleNavKeyDown(event, homeItem.onSelect)}
                  />
                )}
                {expandedPinnedItems.length > 0 && (
                  <SidebarGroup>
                    <SidebarGroupLabel className={SIDEBAR_GROUP_LABEL_BRAND}>Pinned</SidebarGroupLabel>
                    <div className="space-y-0.5">
                      {expandedPinnedItems.map((item) => (
                        <SidebarItem
                          key={item.id}
                          icon={<item.icon className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />}
                          label={item.label}
                          isActive={item.isActive}
                          aria-current={item.isActive ? "page" : undefined}
                          data-sidebar-nav="true"
                          className={SIDEBAR_ITEM_BRAND}
                          onClick={item.onSelect}
                          onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                        />
                      ))}
                    </div>
                  </SidebarGroup>
                )}
                {groups.map((group) => (
                  <SidebarGroup key={group.id}>
                    {group.items.length > 1 && (
                      <SidebarGroupLabel className={SIDEBAR_GROUP_LABEL_BRAND}>{group.label}</SidebarGroupLabel>
                    )}
                    <div className="space-y-0.5">
                      {group.items.map((item) => (
                        <SidebarItem
                          key={item.id}
                          icon={<item.icon className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />}
                          label={item.label}
                          isActive={item.isActive}
                          aria-current={item.isActive ? "page" : undefined}
                          data-sidebar-nav="true"
                          className={SIDEBAR_ITEM_BRAND}
                          rightElement={
                            item.isExpandable ? (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                            ) : item.isExternal ? (
                              <span className="inline-flex items-center gap-1 rounded-[6px] border-2 border-current px-1 font-mono text-[12px] font-semibold uppercase leading-4 opacity-80">
                                New tab
                                <ExternalLink className="h-3 w-3" aria-hidden />
                              </span>
                            ) : undefined
                          }
                          aria-label={item.isExternal ? `${item.label} (opens in a new tab)` : undefined}
                          onClick={item.onSelect}
                          onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                        />
                      ))}
                    </div>
                  </SidebarGroup>
                ))}
              </div>
            </m.div>
          </AnimatePresence>
        </SidebarContent>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col items-center justify-start w-full mt-3">
          <div className="w-8 border-t border-sidebar-border mb-3" />
          {homeItem && (
            <div className="relative flex justify-center group/rail mb-3">
              <button
                onClick={homeItem.onSelect}
                aria-current={homeItem.isActive ? "page" : undefined}
                className={`${RAIL_NAV} ${
                  homeItem.isActive
                    ? railActiveStyles
                    : "text-cream hover:bg-sidebar-accent border-2 border-transparent"
                } ${navButtonBase}`}
                title={homeItem.label}
                aria-label={`Open ${homeItem.label}`}
              >
                <homeItem.icon className="h-5 w-5 stroke-[2.2]" aria-hidden />
                <span className={RAIL_LABEL}>{railLabel(homeItem.label)}</span>
              </button>
            </div>
          )}
          {railPinnedItems.length > 0 && (
            <>
              <nav className="flex flex-col items-center gap-1 w-full mb-3" aria-label="Pinned rail shortcuts">
                {railPinnedItems.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <div key={item.id} className="relative flex justify-center group/rail">
                      <button
                        onClick={item.onSelect}
                        className={`${RAIL_NAV} ${
                          item.isActive
                            ? railActiveStyles
                            : "text-cream hover:bg-sidebar-accent border-2 border-transparent"
                        } ${navButtonBase}`}
                        title={item.label}
                        aria-label={`Open ${item.label}`}
                      >
                        <ItemIcon className="h-5 w-5 stroke-[2.2]" aria-hidden />
                        <span className={RAIL_LABEL}>{railLabel(item.label)}</span>
                      </button>
                    </div>
                  );
                })}
              </nav>
              <div className="w-8 border-t border-sidebar-border mb-3" />
            </>
          )}
          <nav className="flex flex-col items-center gap-1 w-full" aria-label="Navigation rail">
            {groups.map((group) => {
              const GroupIcon = group.icon;
              const isActive = group.items.some((i) => i.isActive) && !railPinnedItems.some((i) => i.isActive);
              return (
                <div key={group.id} className="relative flex justify-center group/rail">
                  <button
                    onClick={(e) => toggleRailPopover(group.id, e.currentTarget)}
                    className={`${RAIL_NAV} ${
                      isActive ? railActiveStyles : "text-cream hover:bg-sidebar-accent border-2 border-transparent"
                    } ${navButtonBase}`}
                    title={group.label}
                    aria-label={`Open ${group.label} menu`}
                    aria-expanded={activeRailGroup === group.id}
                  >
                    <GroupIcon className="h-5 w-5 stroke-[2.2]" aria-hidden />
                    <span className={RAIL_LABEL}>{railLabel(group.label)}</span>
                  </button>
                </div>
              );
            })}
          </nav>
        </div>
      )}

      <SidebarFooter className="bg-sidebar border-t-2 border-border-ink [@media(max-height:860px)]:py-2.5">
        {isOpen ? (
          <div className="shrink-0 space-y-2.5 [@media(max-height:860px)]:space-y-1.5">
            <div>
              <SidebarProfile
                name={profileName}
                degree={(
                  unifiedIdentity.programme ||
                  profileData?.program ||
                  profileData?.branch ||
                  profileData?.batch ||
                  ""
                ).replace("B.Tech ", "")}
                avatarUrl={shouldDisplayProfilePhoto ? unifiedIdentity.photo || profileData?.image : undefined}
                initials={initials || "ST"}
                onLogout={handleLogOutRequest}
              />
            </div>
            <div className="h-px bg-sidebar-accent" />
            <SidebarThemeControl theme={theme} onThemeChange={handleThemeChange} />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 w-full shrink-0">
            <div>
              <SidebarProfile
                avatarUrl={shouldDisplayProfilePhoto ? unifiedIdentity.photo || profileData?.image : undefined}
                initials={initials || "ST"}
                onProfileClick={() => selectTab("profile")}
              />
            </div>
            <SidebarThemeControl theme={theme} onThemeChange={handleThemeChange} />
          </div>
        )}
      </SidebarFooter>

      <AnimatePresence>
        {activeRailGroup && (
          <m.div
            ref={flyoutRef}
            initial={{ opacity: 0, scale: 0.95, x: -10 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.95, x: -10 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            style={{ top: railPopoverTop }}
            className="absolute left-[76px] z-50 w-56 rounded-2xl border border-sidebar-border bg-popover p-2 text-popover-foreground shadow-2xl"
          >
            {activeRailGroup === "account" ? (
              <div>
                <div className="px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-sidebar-foreground border-b border-sidebar-border pb-1.5 mb-1.5">
                  Account
                </div>
                <div className="space-y-1">
                  {groups
                    .find((g) => g.id === "account")
                    ?.items.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          item.onSelect();
                          setActiveRailGroup(null);
                        }}
                        className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 ${navButtonBase} ${
                          item.isActive
                            ? sidebarActiveStyles
                            : "border-2 border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        }`}
                      >
                        <item.icon
                          className={`h-4 w-4 shrink-0 ${item.isActive ? "text-current" : "text-sidebar-foreground"}`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    ))}
                  <div className="space-y-0.5">
                    <button
                      onClick={() => setIsThemeExpanded(!isThemeExpanded)}
                      className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[color,background-color] duration-150 ${navButtonBase} text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground`}
                    >
                      <Settings className="h-4 w-4 shrink-0 text-sidebar-foreground group-hover:text-sidebar-foreground" />
                      <span className="truncate flex-1 text-left">Theme</span>
                      <m.div animate={{ rotate: isThemeExpanded ? 90 : 0 }} transition={{ duration: 0.18 }}>
                        <ChevronRight className="h-3 w-3 text-sidebar-foreground" />
                      </m.div>
                    </button>
                    <m.div
                      initial={false}
                      animate={{ height: isThemeExpanded ? "auto" : 0, opacity: isThemeExpanded ? 1 : 0 }}
                      transition={{ duration: 0.18, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="pl-6 space-y-1 py-1">
                        {(
                          [
                            ["light", "Light"],
                            ["dark", "Dark"],
                          ] as const
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            onClick={(e) => handleThemeChange(value, e)}
                            aria-pressed={theme === value}
                            className="flex items-center gap-2 w-full text-left text-xs text-sidebar-foreground hover:text-sidebar-foreground py-0.5 transition-colors"
                          >
                            <span
                              className={`flex h-3 w-3 items-center justify-center rounded-full border transition-colors ${theme === value ? "border-info text-info bg-info-surface" : "border-sidebar-border"}`}
                            >
                              {theme === value && <span className="h-1 w-1 rounded-full bg-info" />}
                            </span>
                            <span className={theme === value ? "text-info font-medium" : ""}>{label}</span>
                          </button>
                        ))}
                      </div>
                    </m.div>
                  </div>
                  <button
                    onClick={() => {
                      handleLogOutRequest();
                      setActiveRailGroup(null);
                    }}
                    className="group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[color,background-color] duration-150 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground mt-1.5 border-t border-sidebar-border pt-1.5"
                  >
                    <LogOut className="h-4 w-4 shrink-0 text-sidebar-foreground" />
                    <span className="truncate">Log out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-sidebar-foreground border-b border-sidebar-border pb-1.5 mb-1.5">
                  {groups.find((g) => g.id === activeRailGroup)?.label}
                </div>
                <div className="space-y-1">
                  {groups
                    .find((g) => g.id === activeRailGroup)
                    ?.items.map((item) => {
                      const activeStyles = railActiveStyles;
                      const inactiveStyles =
                        "border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground hover:translate-x-1";
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            item.onSelect();
                            setActiveRailGroup(null);
                          }}
                          className={`group relative flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-xs font-medium transition-all duration-200 ${navButtonBase} ${
                            item.isActive ? activeStyles : inactiveStyles
                          }`}
                        >
                          <item.icon
                            className={`h-4.5 w-4.5 shrink-0 transition-all duration-300 ${item.isActive ? "text-current" : "text-sidebar-foreground group-hover:text-sidebar-foreground"}`}
                          />
                          <span className="truncate transition-transform duration-300">{item.label}</span>
                          {item.isExpandable && (
                            <ChevronRight
                              className={`h-3.5 w-3.5 ml-auto ${item.isActive ? "text-current" : "text-sidebar-foreground"}`}
                            />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
});
