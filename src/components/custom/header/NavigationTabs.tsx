"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom, unifiedAcademicsAtom, DEFAULT_SEMESTER_ID } from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import OptionPicker from "../shared/primitives/OptionPicker";
import AppLibraryPortal from "./AppLibraryPortal";
import NavigationTabsNeo from "./NavigationTabsNeo";

import { getAssetPath } from "@/lib/utils";
import { formatSemesterName } from "@/lib/formatSemesterName";

import { createTapTracker, getSectionRootTab, hasSectionHome, sectionHomeFor } from "@/lib/sectionHome";
import { useOverlayBack } from "@/lib/overlayStack";
import { animateThemeCircularExpansion } from "../ThemeToggle";
import {
  BookOpen,
  Building,
  CalendarCheck,
  ChevronRight,
  Command,
  GraduationCap,
  Home,
  LayoutGrid,
  Menu,
  RefreshCcw,
  Settings,
  User,
  Wrench,
  WifiOff,
  Calendar,
  Key,
  ArrowLeft,
  Bus,
  Search,
  LogOut,
  Blocks,
  X,
  Rss,
  Layers,
  DoorOpen,
  UserSearch,
  type LucideIcon,
  AlertTriangle,
  Bug,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { AnimatePresence, m } from "framer-motion";
import dynamic from "next/dynamic";

const UniCCSettingsOverlay = dynamic(() => import("./UniCCSettingsOverlay"));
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
  SidebarExpandButton,
} from "@amazecontinuityprojects/amazeui";
import { useSyncTrigger } from "../shared/useSyncTrigger";
import config from "../../../../config.json";
import { shouldShowGpa, shouldShowProfilePhoto } from "@/lib/settingsVisibility";
import {
  activateEntry,
  getModuleRegistry,
  getPinLabel,
  getRailLabel,
  type ModuleEntry,
} from "@/lib/navigation/registry";

import { useDesignSystemId, useEngineConfig, useFeatureDecisions } from "@/lib/designSystem/useDesignSystem";
import { isNavEntryEnabled } from "@/lib/navigation/navGating";
import { getShellExperience } from "@/lib/ui-engine/core/shells";
import {
  resolveShellNavigationMode,
  resolveShellSettingsMode,
  resolveShellSlot,
} from "@/lib/ui-engine/core/composition";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { resolveUxPattern } from "@/lib/ui-engine/core/resolver";
import { useUiScreenId } from "@/lib/ui-engine/core/screenContext";
import {
  normalizeMobileNavPattern,
  normalizeSidebarPattern,
  type NavPatternStyle,
} from "@/lib/ui-engine/core/uxPatterns";

type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  isActive: boolean;
  onSelect: () => void;
  isExpandable?: boolean;
};

type Group = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
};

type MobileNavItem = {
  id: string;
  label: string;
  /** Short registry-sourced name shown under the icon on the bottom rail. */
  shortLabel: string;
  icon: ReactNode;
  isActive: boolean;
  onClick: () => void;
};

/** Pins beyond this stay reachable in the App Library, not on the narrow rail. */
const MAX_VISIBLE_RAIL_PINS = 3;

// UniCC (minimalist) horizontal primary bar: equal flat tabs, blue active tab.
const tabBase = "flex-1 py-3 text-sm font-medium transition-colors";
const tabActive = "bg-blue-600 text-white";
const tabInactive = "bg-gray-200 text-gray-700";

const MobileBottomNav = memo(function MobileBottomNav({
  items,
  onItemTap,
  alwaysVisible = false,
}: {
  items: MobileNavItem[];
  onItemTap: (item: MobileNavItem) => void;
  alwaysVisible?: boolean;
}) {
  return (
    <div
      className={`${alwaysVisible ? "flex" : "md:hidden flex"} fixed bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[380px] z-40 bg-surface/95 border border-border-muted rounded-[24px] p-1.5 shadow-2xl items-center justify-around mobile-bottom-nav-bar`}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onItemTap(item)}
          aria-label={hasSectionHome(item.id) ? `${item.label} — double tap for home` : item.label}
          title={item.label}
          className="flex min-w-0 flex-col items-center justify-center flex-1 gap-0.5 py-1.5 relative select-none cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-transform active:scale-95 motion-reduce:transition-none"
        >
          {item.isActive && <div className="absolute inset-1 rounded-2xl bg-info-surface/90 dark:bg-info/10 z-0" />}
          <div className="relative z-10 flex w-full min-w-0 flex-col items-center justify-center gap-0.5">
            <div
              className={`p-1 transition-[color,transform] duration-200 ${
                item.isActive ? "scale-[1.1] text-info" : "text-text-muted group-hover:text-text-primary"
              }`}
            >
              {item.icon}
            </div>
            <span
              className={`w-full truncate text-center text-xs font-bold leading-4 ${
                item.isActive ? "text-info" : "text-text-muted"
              }`}
            >
              {item.shortLabel}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
});

const navButtonBase = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40";

// Neobrutalism bottom bar, ported verbatim from Anas's simpler-app: 2px ink
// border, hard shadow, ochre active tile, icon-only pinned tabs (Home and
// More keep their labels). Swipe up opens the App Library.
const MobileBottomNavNeo = memo(function MobileBottomNavNeo({
  items,
  onItemTap,
  onSwipeUp,
}: {
  items: MobileNavItem[];
  onItemTap: (item: MobileNavItem) => void;
  /** Swipe up on the bar opens Modules (owner), like a phone's app drawer. */
  onSwipeUp?: () => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <nav
      aria-label="Main"
      onTouchStart={(e) => {
        const t = e.touches[0];
        start.current = t ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={(e) => {
        const s0 = start.current;
        start.current = null;
        const t = e.changedTouches[0];
        if (!s0 || !t || !onSwipeUp) return;
        const dy = t.clientY - s0.y;
        const dx = t.clientX - s0.x;
        // Up at least 40px and mostly vertical; a tap or a sideways drag is not a swipe.
        if (dy < -40 && Math.abs(dx) < Math.abs(dy) * 0.75) onSwipeUp();
      }}
      className="brand-sidebar md:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-[359px]:w-[calc(100%-1rem)] max-w-[420px] z-40 border-2 border-border-ink rounded-[14px] p-1 shadow-brutal-sm flex items-stretch justify-around gap-1 max-[359px]:gap-0.5 mobile-bottom-nav-bar"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onItemTap(item)}
          aria-label={hasSectionHome(item.id) ? `${item.label} — double tap for home` : item.label}
          aria-current={item.isActive ? "page" : undefined}
          title={item.label}
          className={`flex min-w-0 flex-1 min-h-11 flex-col items-center justify-center gap-0.5 rounded-[10px] border-2 px-1 max-[429px]:px-0 py-0.5 select-none cursor-pointer transition-colors motion-reduce:transition-none ${
            item.isActive
              ? "bg-highlight text-highlight-foreground border-border-ink shadow-brutal-sm"
              : "border-transparent text-cream hover:bg-surface-hover"
          }`}
        >
          <span
            className={`flex items-center justify-center [&_svg]:stroke-[2.2] ${
              item.id === "home" || item.id === "modules" ? "[&_svg]:!h-6 [&_svg]:!w-6" : "[&_svg]:!h-7 [&_svg]:!w-7"
            }`}
            aria-hidden
          >
            {item.icon}
          </span>
          {/* Only Home and More are named; pinned tabs are icons (their names
              were cut to "Acade…", "Free Cl…"). The aria-label above still
              names each one. */}
          {item.id === "home" || item.id === "modules" ? (
            <span className="font-label text-xs font-bold leading-none truncate max-w-full max-[429px]:tracking-normal">
              {item.label}
            </span>
          ) : null}
        </button>
      ))}
    </nav>
  );
});

function useScreenUxPattern(slot: "sidebar" | "mobile-nav", screenIdOverride: string | undefined, fallback: string) {
  const engine = useEngineConfig();
  const contextScreenId = useUiScreenId();
  return resolveUxPattern(engine, slot, {
    screenId: screenIdOverride ?? contextScreenId,
    fallback,
    registry: defaultUiEngineRegistry,
  });
}

function NavigationTabs({
  activeTab,
  activeScreenId,
  setActiveTab,
  handleLogOutRequest,
  handleReloadRequest,
  currSemesterID,
  setCurrSemesterID,
  handleLogin,
  setIsReloading,
  username,
  password,
  setPassword,
  settings,
  setSettings,
  attendancePercentage,
  marksData,
  ODhoursData,
  setODhoursIsOpen,
  feedbackStatus,
  setGradesDisplayIsOpen,
  activeAttendanceSubTab,
  setActiveAttendanceSubTab,
  activeToolsSubTab,
  setActiveToolsSubTab,
  activeSubTab,
  setActiveSubTab,
  HostelActiveSubTab,
  setHostelActiveSubTab,
  activeDayscholarSubTab,
  setActiveDayscholarSubTab,
  activeMoreSubTab,
  setActiveMoreSubTab,
  activeProfileSubTab,
  setActiveProfileSubTab,
  onOpenFeedbackStatus,
  onOpenCommandPalette,
  onCollapseScreenChange,
}: any) {
  // Suppress unused warnings to comply with ESLint configurations
  void handleLogOutRequest;
  void setCurrSemesterID;
  void handleLogin;
  void setIsReloading;
  void password;
  void setPassword;
  void activeDayscholarSubTab;
  void setActiveDayscholarSubTab;
  void activeToolsSubTab;
  void setActiveToolsSubTab;
  void feedbackStatus;
  void onOpenFeedbackStatus;

  const sidebarRef = useRef<HTMLDivElement>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [currentIcon, setCurrentIcon] = useState(getAssetPath("/logo.png"));
  const [profileData, setProfileData] = useState<any>(null);

  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);

  const designSystemId = useDesignSystemId();
  const featureDecisions = useFeatureDecisions();
  const engineConfig = useEngineConfig();
  const shellExperience = getShellExperience(designSystemId);
  const navigationSlot = resolveShellSlot("shell.navigation", designSystemId, engineConfig);
  const settingsSlot = resolveShellSlot("shell.settings", designSystemId, engineConfig);
  const navigationMode = resolveShellNavigationMode(navigationSlot, shellExperience.shellId);
  const settingsMode = resolveShellSettingsMode(settingsSlot);
  const usesUniCCHeader = navigationMode === "unicc-header";
  const usesSidebarNavigation = navigationMode === "sidebar";
  const usesBottomNavigation = navigationMode === "bottom-nav";
  const [isUniCCSettingsOpen, setIsUniCCSettingsOpen] = useState(false);
  const sidebarStyleFeature =
    featureDecisions["sidebar-style"]?.variant ??
    (shellExperience.navigationLayout === "sidebar-modern" ? "modern" : "rounded");
  const sidebarFallback: NavPatternStyle = normalizeSidebarPattern(sidebarStyleFeature, "rounded");
  const sidebarUx = useScreenUxPattern("sidebar", activeScreenId, sidebarFallback);
  const sidebarStyle: NavPatternStyle =
    sidebarUx.source === "fallback" ? sidebarFallback : normalizeSidebarPattern(sidebarUx.value, sidebarFallback);
  const mobileNavUx = useScreenUxPattern("mobile-nav", activeScreenId, sidebarStyle);
  const mobileNavStyle: NavPatternStyle =
    mobileNavUx.source === "fallback" ? sidebarStyle : normalizeMobileNavPattern(mobileNavUx.value, sidebarStyle);
  const isScreenNavEnabled = useCallback(
    (tabId: string) => isNavEntryEnabled(tabId, designSystemId, featureDecisions),
    [designSystemId, featureDecisions],
  );

  // Progressive disclosure
  const [showAcademicsPanel, setShowAcademicsPanel] = useState(activeTab === "academics");
  const [showToolsPanel, setShowToolsPanel] = useState(activeTab === "tools");
  const [showHostelPanel, setShowHostelPanel] = useState(activeTab === "hostel");
  const [activeRailGroup, setActiveRailGroup] = useState<string | null>(null);
  const [isAppLibraryOpen, setIsAppLibraryOpen] = useState(false);

  // System back (incl. Android predictive back) dismisses the App Library
  // directly, before screen navigation does
  useOverlayBack("app-library", isAppLibraryOpen, () => setIsAppLibraryOpen(false));

  // Theme settings (next-themes)
  const { theme, setTheme } = useTheme();

  // The pin limit used to fail silently. One small status message, shared by
  // every pin control in this sheet, now names the limit and the recovery.
  const [pinToast, setPinToast] = useState<string | null>(null);
  const pinToastTimer = useRef<number | null>(null);
  const showPinToast = useCallback((message: string) => {
    setPinToast(message);
    if (pinToastTimer.current !== null) window.clearTimeout(pinToastTimer.current);
    pinToastTimer.current = window.setTimeout(() => setPinToast(null), 2600);
  }, []);
  useEffect(
    () => () => {
      if (pinToastTimer.current !== null) window.clearTimeout(pinToastTimer.current);
    },
    [],
  );

  // A first-use hint makes the section-home gesture discoverable without
  // changing the gesture itself (and without a permanent label on every rail
  // item). Dismiss once; the preference survives reloads.
  const [showDoubleTapHint, setShowDoubleTapHint] = useState(false);
  useEffect(() => {
    try {
      setShowDoubleTapHint(localStorage.getItem("amaze_double_tap_hint_seen") !== "true");
    } catch {
      setShowDoubleTapHint(true);
    }
  }, []);
  const dismissDoubleTapHint = useCallback(() => {
    setShowDoubleTapHint(false);
    try {
      localStorage.setItem("amaze_double_tap_hint_seen", "true");
    } catch {}
  }, []);

  // Expanded mode depends on settings
  const isExpandedMode = !settings.isSidebarCollapsed;
  const isOpen = isExpandedMode;

  // Command palette logic
  const openCommandPalette = useCallback(() => {
    onOpenCommandPalette?.();
    setActiveRailGroup(null);
  }, [onOpenCommandPalette]);

  const openReportProblem = useCallback(() => {
    // Best-effort: surface feedback/report entry point; fall back to command palette.
    window.dispatchEvent(new CustomEvent("feedback:open", { detail: { source: "sidebar" } }));
    window.dispatchEvent(new CustomEvent("open-report-problem"));
    openCommandPalette();
  }, [openCommandPalette]);

  useEffect(() => {
    const updateIcon = () => {
      const savedIcon = localStorage.getItem("app-icon") || "default";
      setCurrentIcon(getAssetPath(savedIcon === "fire" ? "/images/icons/fire.png" : "/logo.png"));
    };

    updateIcon();
    window.addEventListener("app-icon-changed", updateIcon);

    try {
      const stored = localStorage.getItem("profile");
      if (stored) setProfileData(JSON.parse(stored));
    } catch (e) {}

    return () => {
      window.removeEventListener("app-icon-changed", updateIcon);
    };
  }, []);

  // No swipe-up gesture — App Library is opened only via the Modules button

  // Keep the matching drill-in panel open for section-level destinations.
  useEffect(() => {
    if (activeTab === "academics") {
      setShowAcademicsPanel(true);
      setShowToolsPanel(false);
      setShowHostelPanel(false);
    } else if (activeTab === "tools") {
      setShowToolsPanel(true);
      setShowAcademicsPanel(false);
      setShowHostelPanel(false);
    } else if (activeTab === "hostel") {
      setShowHostelPanel(true);
      setShowToolsPanel(false);
      setShowAcademicsPanel(false);
    } else {
      setShowAcademicsPanel(false);
      setShowToolsPanel(false);
      setShowHostelPanel(false);
    }
  }, [activeTab]);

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
  }, [activeRailGroup]);

  // Close rail popover if expanded state changes
  useEffect(() => {
    if (isOpen) {
      setActiveRailGroup(null);
    }
  }, [isOpen]);

  const isHosteller = profileData?.isHosteller;
  const residentialStatus = settings?.residentialStatus;

  // Semester Summary Data Calculations
  const totalODHours =
    ODhoursData && ODhoursData.length > 0 && ODhoursData[0].courses
      ? ODhoursData.reduce((sum: number, day: any) => sum + day.total, 0)
      : 0;
  const credits = marksData?.cgpa
    ? Number(marksData.cgpa.creditsEarned) + Number(marksData.cgpa.nonGradedRequirement || 0)
    : unifiedAcademics.cgpa || "-";
  const normalizedOverallAttendance =
    settings.attendancePercentageOrString === "percentage"
      ? unifiedAcademics.overallAttendancePercentage > 0
        ? `${unifiedAcademics.overallAttendancePercentage}%`
        : undefined
      : unifiedAcademics.overallAttendanceFormatted;
  const attendanceValue =
    (attendancePercentage?.[settings.attendancePercentageOrString]
      ? `${attendancePercentage[settings.attendancePercentageOrString]}${settings.attendancePercentageOrString === "percentage" ? "%" : ""}`
      : normalizedOverallAttendance) || "-";

  const profileName =
    settings.friendlyName ||
    unifiedIdentity.friendlyName ||
    unifiedIdentity.name ||
    profileData?.name ||
    username ||
    "Student";
  const shouldDisplayGpa = shouldShowGpa(settings);
  const shouldDisplayProfilePhoto = shouldShowProfilePhoto(settings);
  const initials = String(profileName)
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const persistSidebarState = useCallback(
    (nextCollapsed: boolean) => {
      setSettings((prev) => ({ ...prev, isSidebarCollapsed: nextCollapsed }));
    },
    [setSettings],
  );

  const handleReloadClick = useCallback(async () => {
    setIsSpinning(true);
    await handleReloadRequest();
    window.setTimeout(() => setIsSpinning(false), 600);
  }, [handleReloadRequest]);

  const { isOffline, triggerSync: handleSyncClick } = useSyncTrigger(handleReloadClick);

  const selectTab = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      window.scrollTo(0, 0);
    },
    [setActiveTab],
  );

  const openFullSettingsPage = useCallback(() => {
    setIsUniCCSettingsOpen(false);
    selectTab("profile");
    setActiveProfileSubTab("settings");
  }, [selectTab, setActiveProfileSubTab]);

  const openSettingsSurface = useCallback(() => {
    if (settingsMode === "overlay") {
      setIsUniCCSettingsOpen(true);
      return;
    }
    openFullSettingsPage();
  }, [settingsMode, openFullSettingsPage]);

  useEffect(() => {
    if (settingsMode !== "overlay") setIsUniCCSettingsOpen(false);
  }, [settingsMode]);

  const handleShellTabSelect = useCallback(
    (tab: string) => {
      if (tab === "profile" && settingsMode === "overlay") {
        setIsUniCCSettingsOpen(true);
        return;
      }
      selectTab(tab);
    },
    [settingsMode, selectTab],
  );

  const toggleRailPopover = useCallback((groupId: string) => {
    setActiveRailGroup((current) => (current === groupId ? null : groupId));
  }, []);

  // Removed old layout items as they are now fully isolated inside AppLibraryPortal

  const tabIcons = useMemo<Record<string, { icon: React.ReactNode; label: string }>>(
    () => ({
      attendance:
        activeAttendanceSubTab === "calendar"
          ? { icon: <Calendar className="h-5 w-5 stroke-[2]" />, label: getPinLabel("attendance") }
          : { icon: <CalendarCheck className="h-5 w-5 stroke-[2]" />, label: getPinLabel("attendance") },
      academics: { icon: <GraduationCap className="h-5 w-5 stroke-[2]" />, label: getPinLabel("academics") },
      tools: { icon: <Layers className="h-5 w-5 stroke-[2]" />, label: getPinLabel("tools") },
      clubs: { icon: <LayoutGrid className="h-5 w-5 stroke-[2]" />, label: getPinLabel("clubs") },
      community: { icon: <Rss className="h-5 w-5 stroke-[2]" />, label: getPinLabel("community") },
      "free-class": { icon: <DoorOpen className="h-5 w-5 stroke-[2]" />, label: getPinLabel("free-class") },
      "faculty-schedule": {
        icon: <UserSearch className="h-5 w-5 stroke-[2]" />,
        label: getPinLabel("faculty-schedule"),
      },
      transport: { icon: <Bus className="h-5 w-5 stroke-[2]" />, label: getPinLabel("transport") },
      profile: { icon: <User className="h-5 w-5 stroke-[2]" />, label: getPinLabel("profile") },
      credentials: { icon: <Key className="h-5 w-5 stroke-[2]" />, label: getPinLabel("credentials") },
      hostel: { icon: <Home className="h-5 w-5 stroke-[2]" />, label: getPinLabel("hostel") },
    }),
    [activeAttendanceSubTab],
  );

  const togglePin = useCallback(
    (tabId: string) => {
      const current = settings?.pinnedNavTabs ?? [];
      const isPinned = current.includes(tabId);
      const atLimit = !isPinned && current.length >= 4;
      if (atLimit) {
        showPinToast("4 of 4 pins used — unpin one first");
        return;
      }
      const next = isPinned ? current.filter((id: string) => id !== tabId) : [...current, tabId];
      setSettings((prev: any) => {
        const updated = { ...prev, pinnedNavTabs: next };
        return updated;
      });
    },
    [settings, setSettings, showPinToast],
  );

  const rawNavItems = useMemo(() => {
    const pinnedTabs = settings?.pinnedNavTabs ?? [];
    const rawItems: MobileNavItem[] = [
      {
        id: "home",
        icon: <Home className="h-5 w-5 stroke-[2]" />,
        label: "Home",
        shortLabel: getRailLabel("home"),
        isActive: activeTab === "home" && !isAppLibraryOpen,
        onClick: () => {
          setIsAppLibraryOpen(false);
          selectTab("home");
        },
      },
    ];

    if (pinnedTabs.length === 0) {
      rawItems.push({
        id: "search",
        icon: <Search className="h-5 w-5 stroke-[2]" />,
        label: "Search",
        shortLabel: getRailLabel("search"),
        isActive: false,
        onClick: openCommandPalette,
      });
    } else {
      // The rail is a fixed-height strip: show only the first few pins and keep
      // the rest in the App Library, so adding a pin never grows the rail. The
      // active pin is always kept in view when a student has pinned more than fit.
      const pinIsActive = (tabId: string) =>
        tabId === "credentials"
          ? activeTab === "profile" && activeProfileSubTab === "credentials" && !isAppLibraryOpen
          : tabId === "profile" && pinnedTabs.includes("credentials")
            ? activeTab === "profile" && activeProfileSubTab !== "credentials" && !isAppLibraryOpen
            : activeTab === tabId && !isAppLibraryOpen;
      const visiblePinnedTabs =
        pinnedTabs.length > MAX_VISIBLE_RAIL_PINS
          ? [...pinnedTabs]
              .sort((a, b) => Number(pinIsActive(b)) - Number(pinIsActive(a)))
              .slice(0, MAX_VISIBLE_RAIL_PINS)
          : pinnedTabs;
      visiblePinnedTabs.forEach((tabId: string) => {
        if (!isScreenNavEnabled(tabId)) return;
        const t = tabIcons[tabId];
        if (t) {
          rawItems.push({
            id: tabId,
            icon: t.icon,
            label: t.label,
            shortLabel: getRailLabel(tabId),
            isActive: pinIsActive(tabId),
            onClick: () => {
              setIsAppLibraryOpen(false);
              if (tabId === "credentials") {
                selectTab("profile");
                setActiveProfileSubTab("credentials");
              } else {
                selectTab(tabId);
                if (tabId === "attendance") {
                  setActiveAttendanceSubTab("calendar");
                }
              }
            },
          });
        }
      });
    }

    rawItems.push({
      id: "modules",
      icon: <Blocks className="h-5 w-5 stroke-[2]" />,
      label: "Modules",
      shortLabel: getRailLabel("modules"),
      isActive: isAppLibraryOpen,
      onClick: () => {
        setIsAppLibraryOpen((prev) => !prev);
      },
    });

    return rawItems;
  }, [
    settings?.pinnedNavTabs,
    activeTab,
    activeProfileSubTab,
    isAppLibraryOpen,
    selectTab,
    openCommandPalette,
    tabIcons,
    setIsAppLibraryOpen,
    setActiveAttendanceSubTab,
    setActiveProfileSubTab,
    isScreenNavEnabled,
  ]);

  const sidebarActiveStylesRounded = "bg-sidebar-accent border border-sidebar-border text-info font-semibold";
  const sidebarActiveStylesModern =
    "bg-surface-secondary border-2 border-border-ink text-text-primary font-semibold shadow-brutal-sm";
  const railActiveStylesRounded = "bg-sidebar-accent text-info border border-sidebar-border shadow-sm";
  const railActiveStylesModern = "bg-surface-secondary text-text-primary border-2 border-border-ink shadow-brutal-sm";

  const handleThemeChange = (selectedTheme: string, e?: React.MouseEvent<HTMLElement>) => {
    if (theme === selectedTheme) return;
    animateThemeCircularExpansion(e || null, selectedTheme, setTheme);
  };

  // Keyboard navigation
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

  // Navigation Items Memoization
  const navCtx = useMemo(
    () => ({
      selectTab: handleShellTabSelect,
      setActiveSubTab,
      setActiveAttendanceSubTab,
      setActiveToolsSubTab,
      setHostelActiveSubTab,
      setActiveMoreSubTab,
      setActiveProfileSubTab,
      handleLogOutRequest,
      isHosteller,
      residentialStatus,
    }),
    [
      handleShellTabSelect,
      setActiveSubTab,
      setActiveAttendanceSubTab,
      setActiveToolsSubTab,
      setHostelActiveSubTab,
      setActiveMoreSubTab,
      setActiveProfileSubTab,
      handleLogOutRequest,
      isHosteller,
      residentialStatus,
    ],
  );
  const registry = useMemo(() => getModuleRegistry(navCtx), [navCtx]);

  const toNavItem = (entry: ModuleEntry): NavItem => {
    let isActive = false;
    const t = entry.target;
    if (t.kind === "tab") isActive = activeTab === t.tab;
    else if (t.kind === "tabSub") {
      isActive = activeTab === t.tab;
      if (isActive) {
        if (t.subtabKey === "academics") isActive = activeTab === "academics";
        if (t.subtabKey === "tools")
          isActive = activeTab === "tools" && (!activeToolsSubTab || activeToolsSubTab === "overview");
        if (t.subtabKey === "hostel") isActive = activeTab === "hostel";
        if (t.subtabKey === "attendance") isActive = activeTab === "attendance";
        if (t.subtabKey === "profile") isActive = activeTab === "profile";
      }
    } else if (t.kind === "external") {
      isActive = false;
    }
    return {
      id: entry.id,
      label: entry.label,
      icon: entry.icon as any,
      isActive,
      isExpandable: entry.isExpandable,
      onSelect: () => {
        if (entry.id === "academics") {
          selectTab("academics");
          if (!activeSubTab || activeSubTab === "overview") setActiveSubTab("courses-simplified");
          setShowAcademicsPanel(true);
          return;
        }
        if (entry.id === "tools") {
          selectTab("tools");
          setActiveToolsSubTab?.("overview");
          setShowToolsPanel(true);
          return;
        }
        if (entry.id === "hostel") {
          selectTab("hostel");
          if (!HostelActiveSubTab) setHostelActiveSubTab("overview");
          setShowHostelPanel(true);
          return;
        }
        if (entry.id === "profile") {
          openSettingsSurface();
          return;
        }
        activateEntry(entry, navCtx);
      },
    };
  };

  const studyItems = useMemo<NavItem[]>(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === true && e.surfaces.sidebarGroup === "study")
        .filter((e) => isScreenNavEnabled(e.id))
        .map(toNavItem),
    [registry, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, navCtx, isScreenNavEnabled],
  );

  const campusItems = useMemo<NavItem[]>(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === true && e.surfaces.sidebarGroup === "campus")
        .filter((e) => isScreenNavEnabled(e.id))
        .map(toNavItem),
    [registry, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, navCtx, isScreenNavEnabled],
  );

  const toolsItems = useMemo<NavItem[]>(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === true && e.surfaces.sidebarGroup === "tools")
        .filter((e) => isScreenNavEnabled(e.id))
        .map(toNavItem),
    [registry, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, navCtx, isScreenNavEnabled],
  );

  const accountItems = useMemo<NavItem[]>(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === true && e.surfaces.sidebarGroup === "account")
        .filter((e) => isScreenNavEnabled(e.id))
        .map(toNavItem),
    [registry, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, navCtx, isScreenNavEnabled],
  );

  const groups = useMemo<Group[]>(
    () => [
      { id: "study", label: "Study", icon: BookOpen, items: studyItems },
      { id: "campus", label: "Campus", icon: Building, items: campusItems },
      ...(toolsItems.length > 0 ? [{ id: "tools" as const, label: "Tools", icon: Wrench, items: toolsItems }] : []),
      { id: "account", label: "Account", icon: Settings, items: accountItems },
    ],
    [studyItems, campusItems, toolsItems, accountItems],
  );

  const uniccSettingsItem = useMemo<NavItem | undefined>(() => {
    const item = accountItems.find((entry) => entry.id === "profile");
    return item ? { ...item, label: "Settings" } : undefined;
  }, [accountItems]);

  const uniccPrimaryItems = useMemo<NavItem[]>(() => {
    const findNav = (id: string) => {
      const entry = registry.find((e) => e.id === id);
      return entry && isScreenNavEnabled(entry.id) ? toNavItem(entry) : undefined;
    };
    const hostelNav = findNav("hostel");
    return [
      { item: findNav("calendar"), label: "Attendance" },
      { item: findNav("academics"), label: "Exams" },
      hostelNav ? { item: hostelNav, label: "Hostel" } : { item: findNav("transport"), label: "Transport" },
    ].flatMap(({ item, label }) => (item ? [{ ...item, label }] : []));
  }, [registry, activeTab, activeSubTab, activeToolsSubTab, HostelActiveSubTab, navCtx, isScreenNavEnabled]);

  const pinnedItems = useMemo(() => {
    const pinnedTabs = settings?.pinnedNavTabs ?? [];
    const tabData: Record<string, { label: string; icon: any; onSelect: () => void; isActive: boolean }> = {
      attendance: {
        label: "Calendar",
        icon: CalendarCheck,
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
      clubs: {
        label: "Club Hub",
        icon: LayoutGrid,
        isActive: activeTab === "clubs",
        onSelect: () => {
          selectTab("clubs");
        },
      },
      community: {
        label: "Announcements",
        icon: Rss,
        isActive: activeTab === "community",
        onSelect: () => {
          selectTab("community");
        },
      },
      "free-class": {
        label: "Free Classroom",
        icon: DoorOpen,
        isActive: activeTab === "free-class" || (activeTab === "tools" && activeToolsSubTab === "free-class"),
        onSelect: () => {
          selectTab("free-class");
        },
      },
      "faculty-schedule": {
        label: "Faculty Schedule",
        icon: UserSearch,
        isActive: activeTab === "faculty-schedule",
        onSelect: () => {
          selectTab("faculty-schedule");
        },
      },
      transport: {
        label: "Transport",
        icon: Bus,
        isActive: activeTab === "transport",
        onSelect: () => {
          selectTab("transport");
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
      hostel: {
        label: "Hostel Hub",
        icon: Home,
        isActive: activeTab === "hostel",
        onSelect: () => {
          selectTab("hostel");
          setHostelActiveSubTab("overview");
        },
      },
    };
    // One name per destination, read from the registry rather than retyped in
    // each nav surface (sidebar, rail, app library, pin chips).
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

  const academicsItems = useMemo(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === "drill-in" && e.group === "Academics")
        .filter((e) => isScreenNavEnabled(e.id))
        .map((e) => {
          const item = toNavItem(e);
          const t = e.target as any;
          let isActive = activeTab === "academics";
          if (isActive && t.kind === "tabSub") {
            if (t.subtab === "courses-simplified") {
              isActive = ["courses-simplified", "simplified-academics", "overview", "course-dashboard"].includes(
                activeSubTab,
              );
            } else isActive = activeSubTab === t.subtab;
          }
          return {
            ...item,
            isActive,
            onSelect: () => {
              activateEntry(e, navCtx);
              if (t.kind === "tabSub") {
                selectTab("academics");
                setActiveSubTab(t.subtab);
              }
            },
          };
        }),
    [registry, activeTab, activeSubTab, navCtx, selectTab, setActiveSubTab, isScreenNavEnabled],
  );

  const toolsSubItems = useMemo(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === "drill-in" && (e.group === "Tools" || e.id.startsWith("tools-")))
        .filter((e) => isScreenNavEnabled(e.id))
        .map((e) => {
          const item = toNavItem(e);
          const t = e.target as any;
          let isActive = activeTab === "tools";
          if (isActive && t.kind === "tabSub" && t.subtabKey === "tools") {
            if (t.subtab === "overview") isActive = activeToolsSubTab === "overview" || !activeToolsSubTab;
            else isActive = activeToolsSubTab === t.subtab;
          }
          if (e.id === "tools-cabshare")
            isActive = activeTab === "cabshare" || (activeTab === "tools" && activeToolsSubTab === "cabshare");
          return {
            ...item,
            isActive,
            onSelect: () => {
              activateEntry(e, navCtx);
              if (t.kind === "tabSub" && t.subtabKey === "tools") {
                selectTab("tools");
                setActiveToolsSubTab?.(t.subtab);
              }
            },
          };
        }),
    [registry, activeTab, activeToolsSubTab, navCtx, selectTab, setActiveToolsSubTab, isScreenNavEnabled],
  );

  const hostelSubItems = useMemo(
    () =>
      registry
        .filter((e) => e.surfaces.sidebar === "drill-in" && e.group === "Hostel")
        .filter((e) => isScreenNavEnabled(e.id))
        .map((e) => {
          const item = toNavItem(e);
          const t = e.target as any;
          let isActive = activeTab === "hostel";
          if (isActive && t.kind === "tabSub" && t.subtabKey === "hostel") isActive = HostelActiveSubTab === t.subtab;
          return {
            ...item,
            isActive,
            onSelect: () => {
              activateEntry(e, navCtx);
              if (t.kind === "tabSub" && t.subtabKey === "hostel") {
                selectTab("hostel");
                setHostelActiveSubTab(t.subtab);
              }
            },
          };
        }),
    [registry, activeTab, HostelActiveSubTab, navCtx, selectTab, setHostelActiveSubTab, isScreenNavEnabled],
  );

  /**
   * Single tap does the tab's normal thing; a second tap on the same icon inside
   * `DOUBLE_TAP_MS` takes that section to its home sub-screen.
   *
   * The first tap is *not* delayed waiting to see whether a second follows: an
   * icon that felt laggy would be worse than a double tap being one step late,
   * which is how Android's own double-tap-to-top behaves.
   */
  const navTaps = useMemo(() => createTapTracker(), []);

  const handleNavItemTap = useCallback(
    (item: { id: string; onClick: () => void; isActive: boolean }) => {
      const outcome = navTaps.tap(item.id, { wasActive: item.isActive });
      if (outcome.kind === "single") {
        item.onClick();
        return;
      }

      if (item.id === "modules") {
        setIsAppLibraryOpen(true);
        return;
      }

      if (item.id === "search") {
        openCommandPalette();
        return;
      }

      sectionHomeFor(item.id, {
        setActiveAttendanceSubTab,
        setActiveSubTab,
        setActiveToolsSubTab,
        setActiveDayscholarSubTab,
        setActiveMoreSubTab,
        setActiveProfileSubTab,
        setHostelActiveSubTab,
      });

      setIsAppLibraryOpen(false);
      const targetTab = getSectionRootTab(item.id);
      selectTab(targetTab);
      // When the first tap switched sections it already committed and wrote
      // that section as its own screen, so fold this move into it. Otherwise the
      // double tap would be two Back steps instead of one.
      if (outcome.collapseFirstTap) {
        onCollapseScreenChange?.();
      }
    },
    [
      navTaps,
      selectTab,
      setIsAppLibraryOpen,
      openCommandPalette,
      onCollapseScreenChange,
      setActiveAttendanceSubTab,
      setActiveSubTab,
      setActiveToolsSubTab,
      setActiveDayscholarSubTab,
      setActiveMoreSubTab,
      setActiveProfileSubTab,
      setHostelActiveSubTab,
    ],
  );

  const handleUniCCTabTap = useCallback(
    (item: NavItem) => {
      if (item.id !== "calendar") {
        handleNavItemTap({ id: item.id, onClick: item.onSelect, isActive: item.isActive });
        return;
      }

      const outcome = navTaps.tap("attendance", { wasActive: item.isActive });
      if (outcome.kind === "single") {
        item.onSelect();
        return;
      }

      sectionHomeFor("attendance", { setActiveAttendanceSubTab });
      setIsAppLibraryOpen(false);
      selectTab("calendar");
      if (outcome.collapseFirstTap) onCollapseScreenChange?.();
    },
    [handleNavItemTap, navTaps, setActiveAttendanceSubTab, setIsAppLibraryOpen, selectTab, onCollapseScreenChange],
  );

  const handleUniCCTabKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;

    const buttons = Array.from(
      event.currentTarget
        .closest<HTMLElement>("[data-unicc-navigation='true']")
        ?.querySelectorAll<HTMLButtonElement>("[data-unicc-nav-item='true']") ?? [],
    );
    if (buttons.length === 0) return;

    event.preventDefault();
    const currentIndex = buttons.indexOf(event.currentTarget);
    if (event.key === "Home") {
      buttons[0]?.focus();
    } else if (event.key === "End") {
      buttons[buttons.length - 1]?.focus();
    } else {
      const direction = event.key === "ArrowRight" ? 1 : -1;
      buttons[(currentIndex + direction + buttons.length) % buttons.length]?.focus();
    }
  }, []);

  const renderMobileNav = (navStyle: "rounded" | "modern") => {
    return (
      <>
        {/* Floating pill bottom navigation. z-40, deliberately below every
            overlay surface: the option-picker portal paints at z-50, sheets at
            z-55/60. At z-55 this pill floated *above* an open picker — staying
            bright and tappable under the dim, swallowing outside-taps meant to
            dismiss, and covering popups that extended into its region. A bottom
            nav must dim with the page, not hover over modals. */}
        {navigationMode !== "unicc-header" && (
          <div data-sidebar-style={navStyle}>
            {designSystemId === "neobrutalism" ? (
              <MobileBottomNavNeo
                items={rawNavItems}
                onItemTap={handleNavItemTap}
                onSwipeUp={settings.swipeUpModules !== false ? () => setIsAppLibraryOpen(true) : undefined}
              />
            ) : (
              <MobileBottomNav items={rawNavItems} onItemTap={handleNavItemTap} alwaysVisible={usesBottomNavigation} />
            )}
          </div>
        )}

        {usesSidebarNavigation && showDoubleTapHint && (
          <div className="md:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+86px)] left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-[360px] z-30 flex items-start gap-2 rounded-2xl border border-border-muted bg-surface/95 px-3 py-2 text-sm font-medium text-text-muted shadow-2xl">
            <span className="flex-1">Tip: tap the active tab again to go to its home.</span>
            <button
              type="button"
              onClick={dismissDoubleTapHint}
              aria-label="Dismiss navigation tip"
              className="shrink-0 rounded-md p-0.5 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Above the App Library sheet so the pin-limit message is actually
            seen at the moment the fifth pin is tapped. */}
        {pinToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] left-1/2 -translate-x-1/2 z-[70] max-w-[calc(100%-2rem)] rounded-xl border border-border-ink bg-text-primary px-4 py-2 text-sm font-bold text-surface shadow-2xl"
          >
            {pinToast}
          </div>
        )}

        <AppLibraryPortal
          open={isAppLibraryOpen}
          onClose={() => setIsAppLibraryOpen(false)}
          settings={settings}
          setSettings={setSettings}
          selectTab={handleShellTabSelect}
          setActiveAttendanceSubTab={setActiveAttendanceSubTab}
          setActiveToolsSubTab={setActiveToolsSubTab}
          setActiveSubTab={setActiveSubTab}
          setHostelActiveSubTab={setHostelActiveSubTab}
          setActiveMoreSubTab={setActiveMoreSubTab}
          setActiveProfileSubTab={setActiveProfileSubTab}
          handleLogOutRequest={handleLogOutRequest}
          handleReloadRequest={handleReloadRequest}
          isHosteller={isHosteller}
          residentialStatus={residentialStatus}
          theme={theme}
          handleThemeChange={handleThemeChange}
          openCommandPalette={openCommandPalette}
          tabIcons={tabIcons}
          togglePin={togglePin}
        />
      </>
    );
  };

  const isModernSidebar = sidebarStyle === "modern";
  const sidebarRootClass = isModernSidebar
    ? "brand-sidebar top-0 left-0 h-[100dvh] rounded-none border-0 border-r-2 border-border-ink shadow-none !duration-200 motion-reduce:!duration-0"
    : "brand-sidebar top-0 left-0 h-[100dvh]";
  const sidebarHeaderClass = isModernSidebar
    ? "border-b-2 border-border-ink [@media(max-height:860px)]:pb-3 [@media(max-height:860px)]:pt-3"
    : undefined;
  const sidebarActiveStyles = isModernSidebar ? sidebarActiveStylesModern : sidebarActiveStylesRounded;
  const railActiveStyles = isModernSidebar ? railActiveStylesModern : railActiveStylesRounded;
  const navInactiveStyles = isModernSidebar
    ? "text-text-muted hover:bg-surface-secondary hover:text-text-primary"
    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground";
  const navItemRadius = isModernSidebar ? "rounded-[10px]" : "rounded-lg";

  return (
    <>
      {usesUniCCHeader && (
        <header
          data-shell-experience={shellExperience.shellId}
          data-shell-navigation={navigationMode}
          data-shell-navigation-slot={navigationSlot}
          data-scrollable
          className="unicc-header sticky top-0 z-30 w-full min-w-0"
        >
          {uniccSettingsItem ? (
            <button
              type="button"
              data-unicc-settings-action="true"
              onClick={openSettingsSurface}
              aria-label={uniccSettingsItem.label}
              title={uniccSettingsItem.label}
              className="unicc-settings-action flex w-12 items-center justify-center bg-gray-400 text-white text-sm font-medium hover:bg-gray-500"
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
          <nav
            data-unicc-navigation="true"
            aria-label="Primary navigation"
            className="unicc-primary-nav min-w-0 flex-1"
          >
            <div className="unicc-primary-tabs flex w-full min-w-0">
              {uniccPrimaryItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-unicc-nav-item="true"
                  onClick={() => handleUniCCTabTap(item)}
                  onKeyDown={handleUniCCTabKeyDown}
                  aria-current={item.isActive ? "page" : undefined}
                  aria-label={
                    hasSectionHome(item.id === "calendar" ? "attendance" : item.id)
                      ? `${item.label} — double tap for home`
                      : item.label
                  }
                  className={`unicc-tab ${tabBase} ${item.isActive ? tabActive : tabInactive}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
          <div role="group" aria-label="Navigation actions" className="flex shrink-0 items-stretch">
            <button
              type="button"
              onClick={handleReloadClick}
              aria-label={isSpinning ? "Reloading data" : "Reload data"}
              title={isSpinning ? "Reloading..." : "Reload"}
              aria-live="polite"
              className="unicc-reload-action flex w-12 items-center justify-center bg-blue-500 text-white text-sm font-medium hover:bg-blue-700"
            >
              <RefreshCcw className={`h-4 w-4 ${isSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        </header>
      )}
      {settingsMode === "overlay" && isUniCCSettingsOpen && (
        <UniCCSettingsOverlay
          open={isUniCCSettingsOpen}
          onClose={() => setIsUniCCSettingsOpen(false)}
          settings={settings}
          setSettings={setSettings}
          currSemesterID={currSemesterID}
          setCurrSemesterID={setCurrSemesterID}
          handleLogin={handleLogin}
          setIsReloading={setIsReloading}
          username={username}
          password={password}
          setPassword={setPassword}
          onReload={handleReloadClick}
          onOpenFullSettings={openFullSettingsPage}
          onLogout={handleLogOutRequest}
        />
      )}
      {renderMobileNav(mobileNavStyle)}

      {designSystemId === "neobrutalism" ? (
        <NavigationTabsNeo
          sidebarRef={sidebarRef}
          flyoutRef={flyoutRef}
          isOpen={isOpen}
          isSpinning={isSpinning}
          profileData={profileData}
          unifiedIdentity={unifiedIdentity}
          settings={settings}
          setSettings={setSettings}
          activeTab={activeTab}
          activeSubTab={activeSubTab}
          activeToolsSubTab={activeToolsSubTab}
          HostelActiveSubTab={HostelActiveSubTab}
          activeProfileSubTab={activeProfileSubTab}
          attendancePercentage={attendancePercentage}
          marksData={marksData}
          totalODHours={totalODHours}
          credits={credits}
          attendanceValue={attendanceValue}
          profileName={profileName}
          initials={initials}
          shouldDisplayGpa={shouldDisplayGpa}
          shouldDisplayProfilePhoto={shouldDisplayProfilePhoto}
          isOffline={isOffline}
          handleSyncClick={handleSyncClick}
          handleReloadRequest={handleReloadRequest}
          openCommandPalette={openCommandPalette}
          handleLogOutRequest={handleLogOutRequest}
          selectTab={selectTab}
          setActiveProfileSubTab={setActiveProfileSubTab}
          setGradesDisplayIsOpen={setGradesDisplayIsOpen}
          persistSidebarState={persistSidebarState}
          isScreenNavEnabled={isScreenNavEnabled}
          registry={registry}
          navCtx={navCtx}
          setHostelActiveSubTab={setHostelActiveSubTab}
        />
      ) : (
        <Sidebar
          ref={sidebarRef}
          data-sidebar-root="true"
          data-sidebar-style={sidebarStyle}
          aria-label="Primary navigation"
          className={usesSidebarNavigation ? sidebarRootClass : "hidden"}
          isOpen={isOpen}
          onOpenChange={(val) => persistSidebarState(!val)}
        >
          {/* Sidebar Header */}
          <SidebarHeader className={sidebarHeaderClass}>
            {isModernSidebar ? (
              <>
                {/* Modern/Anas flat top (keeps old/rounded accessible via sidebar-style) */}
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
                        onClick={() => persistSidebarState(!settings.isSidebarCollapsed)}
                        className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
                        title="Collapse sidebar"
                        aria-label="Collapse sidebar"
                      >
                        <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <m.div
                      key="header-expanded-modern"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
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
                              options={[...config.semesterIDs]
                                .reverse()
                                .map((semId: string) => ({ value: semId, label: formatSemesterName(semId) }))}
                              searchable={false}
                              className="w-full [&>button:first-child]:h-10 [&>button:first-child]:w-full [&>button:first-child]:justify-between [&>button:first-child]:px-3 [&>button:first-child]:rounded-[10px] [&>button:first-child]:border-2 [&>button:first-child]:border-border-ink [&>button:first-child]:bg-surface [&>button:first-child]:shadow-brutal-sm [&>button:first-child_span]:text-sm [&>button:first-child_span]:font-semibold"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleSyncClick}
                            className={`inline-flex min-h-10 w-11 shrink-0 items-center justify-center rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press cursor-pointer ${isOffline ? "bg-highlight text-highlight-foreground" : "bg-surface text-text-primary"}`}
                            title={
                              isOffline
                                ? "You're offline — tap for details"
                                : isSpinning
                                  ? "Syncing..."
                                  : "Sync data from VTOP"
                            }
                            aria-label={
                              isOffline ? "Offline — tap for details" : isSpinning ? "Syncing" : "Sync data from VTOP"
                            }
                            aria-live="polite"
                          >
                            <RefreshCcw
                              className={`h-4.5 w-4.5 ${isSpinning ? "animate-spin" : ""}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                        <div
                          className={`grid gap-1.5 ${shouldDisplayGpa ? "grid-cols-2" : "grid-flow-col auto-cols-fr"} ${activeTab === "home" ? "hidden" : ""}`}
                        >
                          {shouldDisplayGpa && (
                            <button
                              onClick={() => {
                                setSettings((prev: any) => ({ ...prev, CGPAHidden: !prev.CGPAHidden }));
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
                                  <span className="sr-only">
                                    {below ? `, below your ${target}% target` : ", on track"}
                                  </span>
                                </span>
                              );
                            })()}
                          </button>
                          <button
                            onClick={() => setGradesDisplayIsOpen(true)}
                            className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden rounded-[8px] bg-surface-secondary px-2 py-1.5 text-left cursor-pointer transition-colors hover:bg-surface-hover"
                            title="Click to view credits &amp; grades details"
                          >
                            <span className="font-label text-xs font-semibold text-text-muted">Credits</span>
                            <span
                              data-private
                              className="font-display text-base font-bold leading-none text-text-heading"
                            >
                              {credits}
                            </span>
                          </button>
                          {isScreenNavEnabled("od") ? (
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
                          ) : null}
                        </div>
                      </div>
                      <div className={`flex items-stretch gap-2 ${activeTab === "home" ? "hidden" : ""}`}>
                        <button
                          data-sidebar-nav="true"
                          onClick={openCommandPalette}
                          onKeyDown={(event) => handleNavKeyDown(event, openCommandPalette)}
                          className="group flex min-w-0 flex-1 min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-border-muted bg-secondary/25 px-3 py-1.5 text-left text-sm text-text-muted transition-colors hover:bg-surface-secondary"
                          aria-label="Open command palette"
                        >
                          <Command
                            className="h-4 w-4 shrink-0 text-sidebar-foreground transition-colors group-hover:text-sidebar-foreground"
                            aria-hidden="true"
                          />
                          <span className="flex-1 truncate transition-colors group-hover:text-sidebar-foreground">
                            Search
                          </span>
                          <kbd className="rounded-[6px] border border-border-muted bg-surface-secondary px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                            Ctrl K
                          </kbd>
                        </button>
                      </div>
                    </m.div>
                  ) : (
                    <m.div
                      key="header-collapsed-modern"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="mt-2 flex w-full flex-col items-center gap-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => persistSidebarState(isOpen)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
                        title="Expand sidebar"
                        aria-label="Expand sidebar"
                      >
                        <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={handleSyncClick}
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer ${isOffline ? "bg-highlight text-highlight-foreground" : "text-text-muted"}`}
                        title={isOffline ? "You're offline — tap for details" : "Sync data from VTOP"}
                        aria-label={isOffline ? "Offline — tap for details" : "Sync data from VTOP"}
                      >
                        <RefreshCcw className={`h-4.5 w-4.5 ${isSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={openCommandPalette}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary cursor-pointer"
                        title="Search anything (Ctrl+K)"
                        aria-label="Search anything"
                      >
                        <Search className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>
                    </m.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <>
                {/* Original/rounded top (kept accessible) */}
                <div className={`flex items-center ${isOpen ? "justify-between w-full" : "justify-center w-full"}`}>
                  <div className={`flex items-center min-w-0 ${isOpen ? "gap-2.5" : "justify-center"}`}>
                    <img
                      loading="lazy"
                      decoding="async"
                      src={currentIcon}
                      alt="AmazeCC"
                      className="h-7 w-7 object-contain"
                    />
                    {isOpen && (
                      <h2 className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">AmazeCC</h2>
                    )}
                  </div>
                  {isOpen && (
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={handleSyncClick}
                        className={`relative hit-expand group rounded-xl px-2.5 py-1.5 transition-all duration-300 hover:scale-105 flex items-center gap-1.5 text-xs font-bold ${navButtonBase} ${
                          isOffline
                            ? "bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        }`}
                        title={isOffline ? "You're offline — tap for details" : "Sync Data from VTOP"}
                        aria-label={isOffline ? "Offline — tap for details" : "Sync Data from VTOP"}
                        aria-live="polite"
                      >
                        {isOffline ? (
                          <WifiOff className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <RefreshCcw
                            className={`h-3.5 w-3.5 transition-transform ${isSpinning ? "animate-spin text-primary" : "group-hover:rotate-180 duration-500"}`}
                          />
                        )}
                        <span>{isOffline ? "Offline" : "Sync"}</span>
                      </button>
                      <button
                        onClick={() => persistSidebarState(!settings.isSidebarCollapsed)}
                        className={`relative group rounded-xl p-1.5 text-sidebar-foreground/70 transition-all duration-300 hover:bg-sidebar-accent hover:text-sidebar-foreground hover:scale-105 ${navButtonBase}`}
                        title="Collapse sidebar"
                        aria-label="Collapse sidebar"
                      >
                        <Menu className="h-4.5 w-4.5 stroke-[1.9] transition-transform group-hover:scale-110" />
                      </button>
                    </div>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <m.div
                      key="header-expanded"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden space-y-3"
                    >
                      <div className="mt-3 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-2.5 text-sm space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="font-semibold text-sidebar-foreground/75 tracking-wide text-xs uppercase">
                            Current Semester
                          </div>
                          <div role="group" aria-label="Current semester" className="flex max-w-[9rem] shrink-0">
                            <OptionPicker
                              value={settings.currSemesterID || DEFAULT_SEMESTER_ID}
                              onChange={(val) => {
                                handleReloadRequest(val);
                              }}
                              options={config.semesterIDs.map((semId: string) => ({
                                value: semId,
                                label: formatSemesterName(semId),
                              }))}
                              searchable={false}
                              className="w-full [&>button:first-child]:h-auto [&>button:first-child]:p-0 [&>button:first-child]:rounded-none [&>button:first-child]:border-none [&>button:first-child]:shadow-none [&>button:first-child]:justify-end [&>button:first-child]:text-info [&>button:first-child]:hover:underline [&>button:first-child_span]:text-xs [&>button:first-child_span]:font-semibold [&>button:first-child_span]:text-info [&>button:first-child_svg]:h-3 [&>button:first-child_svg]:w-3"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          {shouldDisplayGpa && (
                            <button
                              onClick={() => {
                                setSettings((prev: any) => {
                                  const next = { ...prev, CGPAHidden: !prev.CGPAHidden };
                                  return next;
                                });
                              }}
                              className="flex justify-between items-center w-full text-left hover:bg-sidebar-accent rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer text-sidebar-foreground/70 hover:text-sidebar-foreground"
                              title="Click to show/hide CGPA"
                            >
                              <span className="text-sidebar-foreground/70">CGPA</span>
                              <span
                                data-private
                                className={`font-semibold text-sidebar-foreground transition-all duration-300 ${settings.CGPAHidden ? "blur-[4.5px] select-none" : ""}`}
                              >
                                {marksData?.cgpa?.cgpa || "-"}
                              </span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSettings((prev: any) => {
                                const next = {
                                  ...prev,
                                  attendancePercentageOrString:
                                    prev.attendancePercentageOrString === "percentage" ? "str" : "percentage",
                                };
                                return next;
                              });
                            }}
                            className="flex justify-between items-center w-full text-left hover:bg-sidebar-accent rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer text-sidebar-foreground/70 hover:text-sidebar-foreground"
                            title="Click to toggle attendance format"
                          >
                            <span className="text-sidebar-foreground/70">Attendance</span>
                            {(() => {
                              const target = Number(settings?.targetAttendance) || 75;
                              const below = attendancePercentage?.percentage < target;
                              return (
                                <span
                                  data-private
                                  className={`inline-flex items-center gap-1 font-semibold ${below ? "text-rose-400" : "text-emerald-400"}`}
                                  title={below ? `Below your ${target}% target` : `At or above your ${target}% target`}
                                >
                                  {below ? <AlertTriangle className="w-3 h-3" aria-hidden="true" /> : null}
                                  {attendanceValue}
                                  <span className="sr-only">
                                    {below ? `, below your ${target}% target` : ", on track"}
                                  </span>
                                </span>
                              );
                            })()}
                          </button>
                          <button
                            onClick={() => setGradesDisplayIsOpen(true)}
                            className="flex justify-between items-center w-full text-left hover:bg-sidebar-accent rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer text-sidebar-foreground/70 hover:text-sidebar-foreground"
                            title="Click to view credits & grades details"
                          >
                            <span className="text-sidebar-foreground/70">Credits</span>
                            <span data-private className="font-semibold text-sidebar-foreground">
                              {credits}
                            </span>
                          </button>
                          {isScreenNavEnabled("od") ? (
                            <button
                              onClick={() => {
                                selectTab("od");
                              }}
                              className="flex justify-between items-center w-full text-left hover:bg-sidebar-accent rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer text-sidebar-foreground/70 hover:text-sidebar-foreground"
                              title="Click to view OD tracker details"
                            >
                              <span className="text-sidebar-foreground/70">OD Hours</span>
                              <span className="font-semibold text-sidebar-foreground">{totalODHours}/40</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <button
                        data-sidebar-nav="true"
                        onClick={openCommandPalette}
                        onKeyDown={(event) => handleNavKeyDown(event, openCommandPalette)}
                        className={`group flex w-full items-center gap-2 rounded-xl border border-sidebar-border bg-sidebar-accent/50 px-3 py-2 text-left text-sm text-sidebar-foreground/70 transition-all duration-300 hover:bg-sidebar-accent hover:border-sidebar-border hover:shadow-sm hover:scale-[1.02] ${navButtonBase}`}
                        aria-label="Open command palette"
                      >
                        <Command className="h-4 w-4 shrink-0 text-sidebar-foreground/70 transition-colors group-hover:text-sidebar-foreground/70" />
                        <span className="flex-1 truncate transition-colors group-hover:text-sidebar-foreground/70">
                          Search anything...
                        </span>
                        <kbd className="rounded-md bg-sidebar-accent border border-sidebar-border px-1.5 py-0.5 text-xs font-bold text-sidebar-foreground/70 shadow-sm transition-colors group-hover:bg-sidebar-accent group-hover:text-sidebar-foreground">
                          Ctrl K
                        </kbd>
                      </button>
                    </m.div>
                  ) : (
                    <m.div
                      key="header-collapsed"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="mt-3.5 flex flex-col items-center gap-3 w-full"
                    >
                      <button
                        onClick={openCommandPalette}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors ${navButtonBase}`}
                        title="Search anything... (Ctrl+K)"
                      >
                        <Command className="h-4 w-4" />
                      </button>
                    </m.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </SidebarHeader>

          {/* Navigation Content (Expanded Mode vs Compact Rail) */}
          {isOpen ? (
            <SidebarContent>
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={
                    showAcademicsPanel ? "academics" : showToolsPanel ? "tools" : showHostelPanel ? "hostel" : "primary"
                  }
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -4 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  {!showAcademicsPanel && !showToolsPanel && !showHostelPanel ? (
                    <div className="space-y-4">
                      {pinnedItems.length > 0 && (
                        <SidebarGroup>
                          <SidebarGroupLabel>Pinned</SidebarGroupLabel>
                          <div className="space-y-0.5">
                            {pinnedItems.map((item) => (
                              <SidebarItem
                                key={item.id}
                                icon={<item.icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />}
                                label={item.label}
                                isActive={item.isActive}
                                aria-current={item.isActive ? "page" : undefined}
                                data-sidebar-nav="true"
                                className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${isModernSidebar ? "!rounded-[10px]" : ""}`}
                                onClick={item.onSelect}
                                onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                              />
                            ))}
                          </div>
                        </SidebarGroup>
                      )}

                      {groups.map((group) => (
                        <SidebarGroup key={group.id}>
                          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                          <div className="space-y-0.5">
                            {group.items.map((item) => (
                              <SidebarItem
                                key={item.id}
                                icon={<item.icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />}
                                label={item.label}
                                isActive={item.isActive}
                                aria-current={item.isActive ? "page" : undefined}
                                data-sidebar-nav="true"
                                className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${isModernSidebar ? "!rounded-[10px]" : ""}`}
                                rightElement={
                                  item.isExpandable ? <ChevronRight className="h-3.5 w-3.5 shrink-0" /> : undefined
                                }
                                onClick={item.onSelect}
                                onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                              />
                            ))}
                          </div>
                        </SidebarGroup>
                      ))}
                    </div>
                  ) : showAcademicsPanel ? (
                    <div className="space-y-4">
                      <button
                        onClick={() => setShowAcademicsPanel(false)}
                        className="flex items-center gap-2 px-2 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back</span>
                      </button>

                      <SidebarGroup>
                        <SidebarGroupLabel>Academics</SidebarGroupLabel>
                        <div className="space-y-0.5">
                          {academicsItems.map((item) => (
                            <SidebarItem
                              key={item.id}
                              icon={<item.icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />}
                              label={item.label}
                              isActive={item.isActive}
                              aria-current={item.isActive ? "page" : undefined}
                              data-sidebar-nav="true"
                              className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${isModernSidebar ? "!rounded-[10px]" : ""}`}
                              onClick={item.onSelect}
                              onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                            />
                          ))}
                        </div>
                      </SidebarGroup>
                    </div>
                  ) : showToolsPanel ? (
                    <div className="space-y-4">
                      <button
                        onClick={() => setShowToolsPanel(false)}
                        className="flex items-center gap-2 px-2 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back</span>
                      </button>

                      <SidebarGroup>
                        <SidebarGroupLabel>Tools & Utilities</SidebarGroupLabel>
                        <div className="space-y-0.5">
                          {toolsSubItems.map((item) => (
                            <SidebarItem
                              key={item.id}
                              icon={<item.icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />}
                              label={item.label}
                              isActive={item.isActive}
                              aria-current={item.isActive ? "page" : undefined}
                              data-sidebar-nav="true"
                              className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${isModernSidebar ? "!rounded-[10px]" : ""}`}
                              onClick={item.onSelect}
                              onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                            />
                          ))}
                        </div>
                      </SidebarGroup>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <button
                        onClick={() => setShowHostelPanel(false)}
                        className="flex items-center gap-2 px-2 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back</span>
                      </button>

                      <SidebarGroup>
                        <SidebarGroupLabel>Hostel Hub</SidebarGroupLabel>
                        <div className="space-y-0.5">
                          {hostelSubItems.map((item) => (
                            <SidebarItem
                              key={item.id}
                              icon={<item.icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />}
                              label={item.label}
                              isActive={item.isActive}
                              aria-current={item.isActive ? "page" : undefined}
                              data-sidebar-nav="true"
                              className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${isModernSidebar ? "!rounded-[10px]" : ""}`}
                              onClick={item.onSelect}
                              onKeyDown={(event) => handleNavKeyDown(event, item.onSelect)}
                            />
                          ))}
                        </div>
                      </SidebarGroup>
                    </div>
                  )}
                </m.div>
              </AnimatePresence>
            </SidebarContent>
          ) : (
            /* Compact Mode Rail Content */
            <div className="flex flex-1 min-h-0 flex-col items-center justify-start w-full mt-3">
              {/* Divider */}
              <div className="w-8 border-t border-sidebar-border mb-3" />

              {pinnedItems.length > 0 && (
                <>
                  <nav className="flex flex-col items-center gap-2.5 w-full mb-3" aria-label="Pinned rail shortcuts">
                    {pinnedItems.map((item) => {
                      const ItemIcon = item.icon;
                      return (
                        <div key={item.id} className="relative flex justify-center group/rail">
                          <button
                            onClick={item.onSelect}
                            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-[transform,color,background-color,border-color,box-shadow] duration-200 hover:scale-105 ${
                              item.isActive
                                ? railActiveStyles
                                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground border border-transparent"
                            } ${navButtonBase}`}
                            title={item.label}
                            aria-label={`Open ${item.label}`}
                          >
                            <ItemIcon
                              className={`h-5 w-5 transition-transform duration-300 ${item.isActive ? "scale-110 text-info" : ""}`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </nav>
                  {/* Secondary Divider */}
                  <div className="w-8 border-t border-sidebar-border mb-3" />
                </>
              )}

              {/* Navigation Rail Buttons */}
              <nav className="flex flex-col items-center gap-2.5 w-full" aria-label="Navigation rail">
                {groups.map((group) => {
                  const GroupIcon = group.icon;
                  const isActive =
                    group.id === "study"
                      ? activeTab === "home" ||
                        ["calendar", "od", "circulars", "predictor"].includes(activeTab) ||
                        activeTab === "academics"
                      : group.id === "campus"
                        ? ["clubs", "community", "free-class", "faculty-schedule", "hostel", "transport"].includes(
                            activeTab,
                          )
                        : group.id === "tools"
                          ? activeTab === "tools"
                          : activeTab === "profile" || activeTab === "about";

                  return (
                    <div key={group.id} className="relative flex justify-center group/rail">
                      <button
                        onClick={() => toggleRailPopover(group.id)}
                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-[transform,color,background-color,border-color,box-shadow] duration-200 hover:scale-105 ${
                          isActive
                            ? railActiveStyles
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground border border-transparent"
                        } ${navButtonBase}`}
                        title={group.label}
                        aria-label={`Open ${group.label} menu`}
                        aria-expanded={activeRailGroup === group.id}
                      >
                        <GroupIcon
                          className={`h-5 w-5 transition-transform duration-300 ${isActive ? "scale-110 text-info" : ""}`}
                        />
                      </button>
                    </div>
                  );
                })}
              </nav>
            </div>
          )}

          {/* Profile, Theme, and Logout Footer */}
          <SidebarFooter>
            <AnimatePresence initial={false}>
              {isOpen ? (
                <m.div
                  key="footer-expanded"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="shrink-0 space-y-2.5"
                >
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

                  <div className="h-px bg-sidebar-accent" />

                  <SidebarThemeControl theme={theme} onThemeChange={handleThemeChange} />
                </m.div>
              ) : (
                <m.div
                  key="footer-collapsed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center gap-3 w-full shrink-0"
                >
                  {/* Expand Toggle Button */}
                  <SidebarExpandButton onClick={() => persistSidebarState(!settings.isSidebarCollapsed)} />

                  {/* Theme Toggler (Compact Icon) */}
                  <SidebarThemeControl theme={theme} onThemeChange={handleThemeChange} />

                  {/* Profile Avatar */}
                  <SidebarProfile
                    avatarUrl={shouldDisplayProfilePhoto ? unifiedIdentity.photo || profileData?.image : undefined}
                    initials={initials || "ST"}
                    onProfileClick={() => selectTab("profile")}
                  />
                </m.div>
              )}
            </AnimatePresence>
          </SidebarFooter>

          {/* Floating popover beside the compact rail */}
          <AnimatePresence>
            {activeRailGroup && (
              <m.div
                ref={flyoutRef}
                initial={{ opacity: 0, scale: 0.95, x: -10 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: -10 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute left-[76px] top-12 z-50 w-56 rounded-2xl border border-sidebar-border bg-popover p-2 text-popover-foreground shadow-2xl"
              >
                {activeRailGroup === "account" ? (
                  <div>
                    <div className="px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-sidebar-foreground/70 border-b border-sidebar-border pb-1.5 mb-1.5">
                      Account
                    </div>
                    <div className="space-y-1">
                      {/* My Info */}
                      {groups
                        .find((g) => g.id === "account")
                        ?.items.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              item.onSelect();
                              setActiveRailGroup(null);
                            }}
                            className={`group relative flex w-full items-center gap-2.5 ${navItemRadius} px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 ${navButtonBase} ${
                              item.isActive
                                ? sidebarActiveStyles
                                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                            }`}
                          >
                            <item.icon
                              className={`h-4 w-4 shrink-0 ${item.isActive ? "text-info" : "text-sidebar-foreground/70"}`}
                            />
                            <span className="truncate">{item.label}</span>
                          </button>
                        ))}

                      {/* Theme lives in the sidebar footer in both expanded and
                        compact modes; the old Wrench-icon copy in this popover
                        was the second, conflicting control. */}

                      {/* Log out */}
                      <button
                        onClick={() => {
                          handleLogOutRequest();
                          setActiveRailGroup(null);
                        }}
                        className="group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground mt-1.5 border-t border-sidebar-border pt-1.5"
                      >
                        <LogOut className="h-4 w-4 shrink-0 text-sidebar-foreground/70" />
                        <span className="truncate">Log out</span>
                      </button>
                    </div>
                  </div>
                ) : activeRailGroup === "academics" ? (
                  <div>
                    <button
                      onClick={() => setActiveRailGroup("study")}
                      className="flex items-center gap-1.5 px-2.5 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors border-b border-sidebar-border pb-1.5 mb-1.5 w-full text-left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Back to Study</span>
                    </button>
                    <div className="space-y-0.5 overflow-y-auto max-h-[60vh]" style={{ scrollbarWidth: "none" }}>
                      {academicsItems.map((item, index) => {
                        const showDivider = index === 6;
                        return (
                          <div key={item.id}>
                            {showDivider && <div className="my-1.5 border-t border-sidebar-border" />}
                            <button
                              onClick={() => {
                                item.onSelect();
                                setActiveRailGroup(null);
                              }}
                              className={`group relative flex w-full items-center ${navItemRadius} px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 ${navButtonBase} ${
                                item.isActive
                                  ? sidebarActiveStyles
                                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                              }`}
                            >
                              <item.icon
                                className={`h-4 w-4 shrink-0 ${item.isActive ? "text-info" : "text-sidebar-foreground/70"}`}
                              />
                              <span className="truncate">{item.label}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : activeRailGroup === "hostel-sub" ? (
                  <div>
                    <button
                      onClick={() => setActiveRailGroup("campus")}
                      className="flex items-center gap-1.5 px-2.5 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors border-b border-sidebar-border pb-1.5 mb-1.5 w-full text-left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Back to Campus</span>
                    </button>
                    <div className="space-y-0.5 overflow-y-auto max-h-[60vh]" style={{ scrollbarWidth: "none" }}>
                      {hostelSubItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            item.onSelect();
                            setActiveRailGroup(null);
                          }}
                          className={`group relative flex w-full items-center ${navItemRadius} px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 ${navButtonBase} ${
                            item.isActive
                              ? sidebarActiveStyles
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          }`}
                        >
                          <item.icon
                            className={`h-4 w-4 shrink-0 ${item.isActive ? "text-info" : "text-sidebar-foreground/70"}`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : activeRailGroup === "tools-sub" ? (
                  <div>
                    <button
                      onClick={() => setActiveRailGroup("tools")}
                      className="flex items-center gap-1.5 px-2.5 py-1 text-sm font-bold text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors border-b border-sidebar-border pb-1.5 mb-1.5 w-full text-left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Back to Tools</span>
                    </button>
                    <div className="space-y-0.5 overflow-y-auto max-h-[60vh]" style={{ scrollbarWidth: "none" }}>
                      {toolsSubItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            item.onSelect();
                            setActiveRailGroup(null);
                          }}
                          className={`group relative flex w-full items-center gap-2.5 ${navItemRadius} px-2.5 py-1.5 text-sm font-medium transition-[color,background-color] duration-150 ${navButtonBase} ${item.isActive ? sidebarActiveStyles : navInactiveStyles}`}
                        >
                          <item.icon
                            className={`h-4 w-4 shrink-0 ${item.isActive ? "text-info" : "text-sidebar-foreground/70"}`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-sidebar-foreground/70 border-b border-sidebar-border pb-1.5 mb-1.5">
                      {activeRailGroup === "study" && "Study"}
                      {activeRailGroup === "campus" && "Campus"}
                      {activeRailGroup === "tools" && "Tools"}
                    </div>
                    <div className="space-y-1">
                      {groups
                        .find((g) => g.id === activeRailGroup)
                        ?.items.map((item) => {
                          return (
                            <button
                              key={item.id}
                              onClick={() => {
                                if (item.id === "academics") {
                                  setActiveRailGroup("academics");
                                } else if (item.id === "hostel") {
                                  setActiveRailGroup("hostel-sub");
                                } else if (item.id === "tools") {
                                  setActiveRailGroup("tools-sub");
                                } else {
                                  item.onSelect();
                                  setActiveRailGroup(null);
                                }
                              }}
                              className={`group relative flex w-full items-center gap-3 ${isModernSidebar ? "rounded-[10px] border-2" : "rounded-xl border"} px-3 py-2 text-xs font-medium transition-all duration-200 ${navButtonBase} ${
                                item.isActive
                                  ? railActiveStyles
                                  : isModernSidebar
                                    ? "border-transparent text-text-muted hover:bg-surface-secondary hover:text-text-primary"
                                    : "border-transparent text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground hover:translate-x-1"
                              }`}
                            >
                              <item.icon
                                className={`h-4.5 w-4.5 shrink-0 transition-all duration-300 ${item.isActive ? "text-info scale-110" : "text-sidebar-foreground/70 group-hover:text-sidebar-foreground"}`}
                              />
                              <span className="truncate transition-transform duration-300">{item.label}</span>
                              {item.isExpandable && (
                                <ChevronRight className="h-3.5 w-3.5 ml-auto text-sidebar-foreground/70" />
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
      )}
    </>
  );
}

// The shell only re-renders when one of the values it actually reads changes;
// DashboardContent hands it stable callbacks, so an unrelated atom write no
// longer repaints the whole navigation.
export default memo(NavigationTabs);

// Optimized Sub-component to isolate App Library state & prevent parent re-renders
