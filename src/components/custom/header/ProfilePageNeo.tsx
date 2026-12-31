"use client";

import { shownPins, useShownFeatures } from "@/lib/featureSwitches";
import { syncEngine } from "@/lib/sync-engine";
import {
  X,
  Save,
  LogOut,
  Eye,
  EyeOff,
  User,
  Shield,
  ChevronRight,
  RefreshCcw,
  Key,
  Check,
  Search,
  Keyboard,
  Edit3,
  Copy,
  KeyRound,
} from "lucide-react";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useAtomValue } from "jotai";
import { unifiedIdentityAtom } from "@/store";
import type { UnifiedUserIdentity } from "@/types";
import { Button, cn } from "@amazecontinuityprojects/amazeui";
import { useOverlayBack } from "@/lib/overlayStack";
import { useForgetCredentialsAction } from "../app/useForgetCredentialsAction";
import {
  EmptyPanel,
  GhostButton,
  IconButton,
  KeyValue,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  SubpageScreen,
  SelectField,
  Switch,
} from "../shared/primitives";
// `TILE` was already dead here; `TILE_INTERACTIVE` went with the settings tile
// grid. `LIST_ROW` is the row shell the course overview uses for the same shape.
import { FIELD_INPUT, FOCUS_RING, LIST_ROW, TEXT_BLOCK, TILE_CARD, TONE_ICON_TILE } from "@/lib/uiTokens";
import { parentOf } from "@/lib/settingsNav";
import {
  FONT_PRESETS,
  listDesignSystems,
  listKnownFeatures,
  listScreens,
  resolveScreen,
  getFeatureDef,
  type FontPresetId,
  type ScreenId,
} from "@/lib/designSystem";
import { listShellExperiences } from "@/lib/ui-engine/core/shells";
import { defaultUiEngineRegistry } from "@/lib/ui-engine/core/bootstrap";
import { resolveUxPattern } from "@/lib/ui-engine/core/resolver";
import {
  hasDesignUxOverrides,
  resetDesignUxOverrides,
  setScreenDesignSystem,
  setScreenUxOverride,
  setScreenVariantOverride,
  uxPatternOptionsForSlot,
  type UxSlotKind,
} from "@/lib/ui-engine/core/settingsHelpers";
import { hasDesignUxOverrides as _unused } from "@/lib/ui-engine/core/settingsHelpers";
import {
  useDesignSystemId,
  useEngineConfig,
  useFeatureDecisions,
  useFontPreset,
  useResolvedScreen,
  useSetDesignSystem,
  useSetEngineConfig,
  useSetFeatureDecision,
  useSetFontPreset,
} from "@/lib/designSystem/useDesignSystem";
import { UiEngineRegistryPanel } from "./UiEngineRegistryPanel";
import { MixedProviderProof } from "./MixedProviderProof";
import AboutBody from "./AboutBody";
import ChangelogModal from "./ChangelogModal";
import HallOfFameModal from "./HallOfFameModal";
import TeamModal from "./TeamModal";
import { RegistrationModalContent, BankDayStatusModal } from "./ProfileModals";
import StatusPanel from "../status/StatusPanel";
import AppLockPanel from "../security/AppLockPanel";
import LocalStorageSubpage from "../footer/LocalStorageSubpage";
import ProfileStatusCards from "../profile/ProfileStatusCards";
import AcknowledgementCards from "../profile/AcknowledgementCards";
import BottomSheet from "../shared/BottomSheet";
import PrivateSignInOption, { usePrivateSignIn } from "../shared/PrivateSignInOption";
import { loadCustomModes, resolveMode, type SyncMode } from "@/lib/sync-engine/sync-modes";
import { clearApiCache } from "../exams/GenericApiView";
import { useTheme } from "next-themes";
import { privacyCategories } from "@/lib/privacyMode";

import { ACTION_BUTTON, SettingBox, SettingLink } from "./settings/SettingBox";
import {
  AppearanceSettings,
  BottomBarSettings,
  CustomSyncSettings,
  DataSettings,
  HomePrivacySettings,
  LeaveOutSettings,
  NotificationSettings,
  SemesterSettings,
  SyncSettings,
  firstServer,
} from "./settings/SettingsScreens";
import {
  DRILLDOWNS,
  SECTIONS,
  semesterLabel,
  type SectionConfig,
  type SectionId,
  type SettingsScreen,
} from "./settings/sections";
export { SECTIONS, type SectionConfig, type SectionId };

const TEXT_META = "text-sm text-text-secondary dark:text-text-muted";

export default function ProfilePage({
  currSemesterID,
  setCurrSemesterID,
  handleLogin,
  setIsReloading,
  handleLogOutRequest,
  username,
  password,
  setPassword,
  decimalValues,
  setDecimalValues,
  isDayscholarWithBus,
  setIsDayscholarWithBus,
  residentialStatus,
  setResidentialStatus,
  calendarType,
  setCalendarType,
  isLoggedIn,
  friendlyName,
  setFriendlyName,
  creds,
  refreshKey,
  onCardClick,
  onCredentialsClick,
  onReload,
  onRunSyncMode,
  settings,
  setSettings,
  mode = "settings",
  onOpenShortcutsHelp,
}: any) {
  const handleForgetCredentials = useForgetCredentialsAction();
  // One navigation state for both breakpoints. `null` is the category hub;
  // anything else is that section's page. `mode` is the profile screen's
  // history key, so it decides whether we arrive deep-linked on a section
  // (credentials, from the app library) or on the hub.
  const initialSection: SectionId | null =
    mode === "credentials" || mode === "profile" || mode === "info" ? (mode === "info" ? "profile" : mode) : null;

  /**
   * Where "back" goes from here.
   *
   * Settings is a two-level tree — hub → section → drill-down — not a linear
   * chain of siblings. It was built on `useSubpageStack` with every screen as
   * its own entry, and that primitive walks the array backwards, so opening
   * "Appearance & Theme" (third in the list) made back go to "VTOP Credentials",
   * then "Student Profile", and only then the hub: every screen in the list got
   * a back step whether or not the reader had ever visited it.
   *
   * The primitive is right for the pages that *are* linear (Grade History's
   * overview → insights → subject), so it stays untouched and this keeps the same
   * call shape — `go`, `back`, `reset`, `isRoot`, `canGoBack`, `screen` — over the
   * hierarchy the page actually has.
   */
  const [screen, setScreen] = useState<SettingsScreen>(initialSection ?? "hub");
  const activeSection: Exclude<SettingsScreen, "hub"> | null = screen === "hub" ? null : screen;

  const goBack = useCallback(() => setScreen((cur) => parentOf(cur) as SettingsScreen), []);
  const resetScreen = useCallback(() => setScreen("hub"), []);

  const screens = useMemo(
    () => ({
      screen,
      isRoot: screen === "hub",
      canGoBack: screen !== "hub",
      go: setScreen,
      back: goBack,
      reset: resetScreen,
    }),
    [screen, goBack, resetScreen],
  );

  // System back (incl. Android predictive back) walks drill-down -> section ->
  // hub, and only then falls through to Main's screen history — same order as
  // the in-app BackButton in PageShell.
  useOverlayBack("profile-section", !screens.isRoot, screens.back);

  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const resolvedUsername = unifiedIdentity.regNumber || username;
  const resolvedFriendlyName = friendlyName || unifiedIdentity.friendlyName;
  const resolvedDisplayName = resolvedFriendlyName || unifiedIdentity.name || resolvedUsername || "Student";

  const [selectedSemester, setSelectedSemester] = useState<string>(currSemesterID);
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [tempFriendlyName, setTempFriendlyName] = useState<string>(resolvedFriendlyName || "");
  const [searchQuery, setSearchQuery] = useState("");
  const designSystemId = useDesignSystemId();
  const featureDecisions = useFeatureDecisions();
  const setDesignSystemId = useSetDesignSystem();
  const setFeatureDecisionState = useSetFeatureDecision();
  const resolvedSettingsScreen = useResolvedScreen("settings");
  const [featureScreenId, setFeatureScreenId] = useState<ScreenId>("settings");
  const engineConfig = useEngineConfig();
  const setEngineConfig = useSetEngineConfig();
  const [designUxResetStatus, setDesignUxResetStatus] = useState<string | null>(null);
  const fontPreset = useFontPreset();
  const setFontPreset = useSetFontPreset();
  const [kohaCard, setKohaCard] = useState("");
  const [kohaPassword, setKohaPassword] = useState("");
  const [kohaSaved, setKohaSaved] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [showTeam, setShowTeam] = useState(false);

  const [profileData, setProfileData] = useState<any>(null);
  const [profileImages, setProfileImages] = useState<any>(null);
  const [hostelInfo, setHostelInfo] = useState<any>(null);

  // Modals & Credential States
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const closeModal = () => setActiveModal(null);
  // Destructive sign-out is confirmed explicitly: the sheet lists what goes and
  // what stays before the one-way action runs.
  const [forgetConfirmOpen, setForgetConfirmOpen] = useState(false);
  const confirmForgetCredentials = () => {
    setForgetConfirmOpen(false);
    handleForgetCredentials();
  };
  const handleCardClick = (id: string) => {
    setActiveModal(id);
    onCardClick?.(id);
  };

  // Credentials Section States
  const [credData, setCredData] = useState<any>(null);
  const [, setCredLoading] = useState(true);
  const [changedUsername, setChangedUsername] = useState(username || "");
  const [changedPassword, setChangedPassword] = useState(Array.isArray(password) ? password[0] : password || "");
  const [showPasswords, setShowPasswords] = useState<Record<number, boolean>>({});
  const [showAppPassword, setShowAppPassword] = useState(false);
  const [refreshingCreds, setRefreshingCreds] = useState(false);
  const [lmsUsername, setLmsUsername] = useState("");
  const [lmsPassword, setLmsPassword] = useState("");
  const [showLmsPassword, setShowLmsPassword] = useState(false);
  const [lmsSaved, setLmsSaved] = useState(false);
  const [vtopSaved, setVtopSaved] = useState(false);
  const [customSyncModes, setCustomSyncModes] = useState<SyncMode[]>(() => loadCustomModes());

  // `resolvedTheme` is the theme actually rendered — `theme` is undefined until
  // next-themes mounts, so reading it for a summary value would flash "Light"
  // at a dark-mode user on every first paint.
  const { theme, resolvedTheme, setTheme } = useTheme();

  const displayProfileImage = settings?.showProfilePhoto || mode === "info";

  const updateSetting = (key: string, value: any) => {
    setSettings((prev: any) => {
      const next = { ...prev, [key]: value };
      return next;
    });
  };

  const handleSaveSemester = async () => {
    if (!selectedSemester) return;
    setIsReloading(true);
    await handleLogin(selectedSemester);
    setCurrSemesterID(selectedSemester);
  };

  const handleThemeChange = (val: string) => {
    if (theme === val) return;
    if (typeof document !== "undefined" && (document as any).startViewTransition) {
      (document as any).startViewTransition(() => {
        setTheme(val);
      });
    } else {
      setTheme(val);
    }
  };

  useEffect(() => {
    try {
      setLmsUsername(localStorage.getItem("moodle_username") || "");
      setLmsPassword(localStorage.getItem("moodle_password") || "");
    } catch {}
  }, []);

  // Same persistence contract as `MoodleDisplay` and the Koha form above: the IDs
  // bucket plus the two dedicated keys the boot path reads. This page holds no IDs
  // state of its own, so — like `MoodleDisplay` — it reloads after saving rather
  // than leaving the app's in-memory credentials stale.
  const saveLms = () => {
    try {
      const raw = localStorage.getItem("IDs");
      const ids = raw ? JSON.parse(raw) : {};
      localStorage.setItem("IDs", JSON.stringify({ ...ids, MoodleUsername: lmsUsername, MoodlePassword: lmsPassword }));
      localStorage.setItem("moodle_username", lmsUsername);
      localStorage.setItem("moodle_password", lmsPassword);
    } catch {}
    setLmsSaved(true);
    setTimeout(() => {
      setLmsSaved(false);
      window.location.reload();
    }, 1000);
  };

  const toggleShow = (idx: number) => {
    setShowPasswords((p) => ({ ...p, [idx]: !p[idx] }));
  };
  const copyPassword = async (text: string) => {
    await copyToClipboard(text);
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
  };

  const handleRefreshCreds = async () => {
    setRefreshingCreds(true);
    clearApiCache();
    if (!creds || !creds.cookies) {
      setRefreshingCreds(false);
      return;
    }
    const { authorizedID } = creds;
    if (authorizedID === "DEMO123" || username === "demo") {
      await new Promise((resolve) => setTimeout(resolve, 300));
      setCredData({
        credentials: [
          {
            account: "VTOP Student Portal",
            username: "22BCE1234",
            defaultCredentials: "demo-password-vtop",
            url: "https://vtopcc.vit.ac.in",
            venueDate: "Active Session",
            seatLocation: "N/A",
          },
          {
            account: "Koha Library Card",
            username: "22BCE1234",
            defaultCredentials: "demo-password-koha",
            url: "http://opac.vit.ac.in",
            venueDate: "N/A",
            seatLocation: "N/A",
          },
        ],
      });
      setRefreshingCreds(false);
      return;
    }
    try {
      const w = (await syncEngine.sync("whoami")) as any;
      if (w && !w.error) {
        localStorage.setItem("cache_whoami", JSON.stringify(w));
        setCredData({ credentials: w.credentials || [], ranks: w.ranks || [] });
      }
    } catch (e) {
      console.error("Refresh failed", e);
    } finally {
      setRefreshingCreds(false);
    }
  };

  useEffect(() => {
    setCredLoading(true);
    setChangedUsername(username);
    setChangedPassword(Array.isArray(password) ? password[0] : password || "");

    const applyWhoami = (w: any) => {
      if (w?.credentials || w?.ranks) {
        setCredData({ credentials: w.credentials || [], ranks: w.ranks || [] });
      }
    };

    const showSaved = () => {
      try {
        const copy = JSON.parse(
          localStorage.getItem("cache_whoami") || localStorage.getItem("cache_credentials") || "null",
        );
        if (!copy?.credentials && !copy?.ranks) return false;
        applyWhoami(copy);
        return true;
      } catch {
        return false;
      }
    };
    // The copy on this device first, so the page isn't empty while VTOP answers or when it can't.
    const saved = showSaved();

    if (!creds || !creds.cookies) {
      setCredLoading(false);
      return;
    }

    const { authorizedID } = creds;
    if (authorizedID === "DEMO123" || username === "demo") {
      setCredData({
        credentials: [
          {
            account: "VTOP Student Portal",
            username: "22BCE1234",
            defaultCredentials: "demo-password-vtop",
            url: "https://vtopcc.vit.ac.in",
            venueDate: "Active Session",
            seatLocation: "N/A",
          },
          {
            account: "Koha Library Card",
            username: "22BCE1234",
            defaultCredentials: "demo-password-koha",
            url: "http://opac.vit.ac.in",
            venueDate: "N/A",
            seatLocation: "N/A",
          },
        ],
      });
      setCredLoading(false);
      return;
    }

    if (saved && refreshKey === 0) {
      setCredLoading(false);
      return;
    }

    (async () => {
      try {
        const w = (await syncEngine.sync("whoami")) as any;
        if (w && !w.error) {
          localStorage.setItem("cache_whoami", JSON.stringify(w));
          applyWhoami(w);
          return;
        }
      } catch (e) {
        console.error("Credentials fetch error:", e);
      } finally {
        setCredLoading(false);
      }
      setCredLoading(false);
    })();
  }, [refreshKey, creds, username, password]);

  useEffect(() => {
    setSelectedSemester(currSemesterID);

    if (username === "demo") {
      setProfileData({
        name: "Demo Student",
        branch: "B.Tech Computer Science & Engineering",
        isHosteller: true,
        nativeLanguage: "English",
        nativeState: "Tamil Nadu",
        nationality: "Indian",
        community: "General",
        religion: "None",
        caste: "General",
        physicallyChallenged: "No",
        mobileNumber: "+91 99999 99999",
        friendMobileNumber: "+91 88888 88888",
        aadharNumber: "XXXX-XXXX-XXXX",
        bloodGroup: "O+",
        currentAddress: {
          line1: "VIT Chennai Campus",
          line2: "Vandalur-Kelambakkam Road",
          city: "Chennai",
          pincode: "600127",
        },
        permanentAddress: {
          line1: "VIT Chennai Campus",
          line2: "Vandalur-Kelambakkam Road",
          city: "Chennai",
          pincode: "600127",
        },
      });
      setHostelInfo({ blockName: "D-Block", roomNo: "402" });
      return;
    }

    const storedProfile = localStorage.getItem("profile");
    if (storedProfile) {
      try {
        setProfileData(JSON.parse(storedProfile));
      } catch (e) {
        console.error(e);
      }
    }
    const storedImages = localStorage.getItem("profileImages");
    if (storedImages) {
      try {
        setProfileImages(JSON.parse(storedImages));
      } catch (e) {
        console.error(e);
      }
    }
    const storedHostel = localStorage.getItem("hostel");
    if (storedHostel) {
      try {
        const parsed = JSON.parse(storedHostel);
        setHostelInfo(parsed.hostelInfo || parsed);
      } catch (e) {
        console.error(e);
      }
    }
  }, [currSemesterID, username]);

  useEffect(() => {
    if (!creds || !creds.cookies) return;
    (async () => {
      try {
        let w: any = null;
        try {
          w = JSON.parse(localStorage.getItem("cache_whoami") || "null");
        } catch {}
        if (!w) {
          try {
            w = await syncEngine.sync("whoami");
          } catch {
            w = null;
          }
        }
        if (w && !w.error) {
          localStorage.setItem("cache_whoami", JSON.stringify(w));
          const profile = {
            regNo: w.regNo,
            name: w.name,
            email: w.email,
            mobile: w.mobile,
            dob: w.dob,
            gender: w.gender,
            bloodGroup: w.bloodGroup,
            photoBase64: w.photoBase64,
            isHosteller: w.isHosteller,
            program: w.program,
            nationality: w.nationality,
            nativeLanguage: w.nativeLanguage,
            nativeState: w.nativeState,
            community: w.community,
            religion: w.religion,
            caste: w.caste,
            physicallyChallenged: w.physicallyChallenged,
            aadharNumber: w.aadharNumber,
            currentAddress: w.currentAddress,
            permanentAddress: w.permanentAddress,
            father: w.father,
            mother: w.mother,
            guardian: w.guardian,
            proctor: w.proctor,
            hodDean: w.hodDean,
          };
          setProfileData(profile as any);
          localStorage.setItem("profile", JSON.stringify(profile));
        }
      } catch (e) {
        console.error("Failed to fetch profile", e);
      }
    })();
  }, [creds]);

  const autoInferred = useRef(false);
  useEffect(() => {
    if (!profileData || autoInferred.current) return;
    autoInferred.current = true;
    if (profileData.isHosteller === false && residentialStatus === "hosteller") {
      setResidentialStatus("dayscholar");
    }
    try {
      const transportData = JSON.parse(localStorage.getItem("transportData") || "null");
      if (transportData?.hasRegistration === true) {
        setIsDayscholarWithBus(true);
        if (residentialStatus === "hosteller") setResidentialStatus("dayscholar");
      }
    } catch (_) {}
  }, [profileData]);

  // Unified available sections
  // Sync and its modes live inside Advanced, not on the hub; search still finds them.
  const availableSections = useMemo(() => SECTIONS.filter((s) => s.id !== "sync-modes" && s.id !== "sync-skip"), []);
  const hubSections = useMemo(() => availableSections.filter((s) => s.id !== "sync"), [availableSections]);

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return hubSections;
    const q = searchQuery.toLowerCase().trim();
    return availableSections.filter((s) => `${s.label} ${s.subtitle} ${s.words}`.toLowerCase().includes(q));
  }, [availableSections, hubSections, searchQuery]);

  /**
   * The one value that summarises each section, shown on the right of its hub
   * row — the same slot the course overview fills with a grade or a test count.
   *
   * Without it a settings row is a label, a subtitle and a chevron, which says
   * nothing about what is currently set. With it you can read the term, the
   * theme, the sync cadence and the sign-in state without opening a section.
   */
  const shownFeatures = useShownFeatures();
  const pinnedTabs = useMemo<string[]>(
    () => shownPins(settings?.pinnedNavTabs ?? [], shownFeatures),
    [settings?.pinnedNavTabs, shownFeatures],
  );
  const sectionSummary = useMemo((): Record<SectionId, { value: string; tone?: "emerald" | "amber" | "red" }> => {
    const onBackup = firstServer() === "hono";
    return {
      profile: { value: "" },
      credentials: isLoggedIn ? { value: "Signed in", tone: "emerald" } : { value: "Signed out", tone: "red" },
      preferences: {
        // A pinned "System" is worth showing as such rather than as the theme
        // the OS happens to be in right now.
        value:
          (theme ?? resolvedTheme) === "system" ? "System" : (resolvedTheme ?? theme) === "dark" ? "Dark" : "Light",
      },
      "design-ux": {
        value:
          designSystemId === "classic"
            ? "Classic"
            : designSystemId === "minimalist"
              ? "UniCC Minimalist"
              : "Anas Neobrutalism",
      },
      "home-privacy": { value: privacyCategories(settings).length ? "Private" : "" },
      academic: { value: semesterLabel(currSemesterID).split(" ")[0] },
      sync: {
        value: (resolveMode(settings?.defaultSyncMode || "quarterly", customSyncModes)?.label ?? "Full sync").replace(
          / sync$/i,
          "",
        ),
      },
      "sync-modes": { value: "" },
      "sync-skip": { value: "" },
      navigation: { value: `${pinnedTabs.length} of 4` },
      notifications: { value: "" },
      advanced: { value: onBackup ? "Backup server" : "" },
      about: { value: "v3.2.0" },
    };
  }, [
    settings,
    customSyncModes,
    pinnedTabs,
    isLoggedIn,
    theme,
    resolvedTheme,
    currSemesterID,
    profileData?.branch,
    unifiedIdentity.programme,
    screen,
  ]);

  useEffect(() => {
    setKohaCard(localStorage.getItem("koha_card") || "");
    setKohaPassword(localStorage.getItem("koha_password") || "");
  }, []);
  const saveKoha = () => {
    localStorage.setItem("koha_card", kohaCard);
    localStorage.setItem("koha_password", kohaPassword);
    setKohaSaved(true);
    window.setTimeout(() => setKohaSaved(false), 2000);
  };
  const privateSignIn = usePrivateSignIn();
  const credAccounts =
    credData?.credentials ||
    credData?.tables?.[0]?.rows?.map((r: any) => {
      const h = credData.tables[0].headers || [];
      return {
        account: r[h[0]] || "",
        username: r[h[1]] || "",
        defaultCredentials: r[h[2]] || "",
        url: r[h[3]] || "",
        venueDate: r[h[4]] || "",
        seatLocation: r[h[5]] || "",
      };
    }) ||
    [];

  /* ─────────────────────────────────────────────────────────────
     RENDER: Category Specific Setting Blocks
  ───────────────────────────────────────────────────────────── */

  // 1. Student Info Section
  const renderProfileContent = () => (
    <div className="space-y-6">
      {/* Identity header. This was the page-level "Top Profile Summary Header
          Card" that sat above every settings screen — a photo, a name, a branch,
          a residential badge, two quick actions and the search field, all of it
          repeated over Appearance, Academic, Sync, Advanced and About.

          It belonged here. The name is also editable here, the photo obeys the
          same `showProfilePhoto` privacy switch, and the Shortcuts / Sign Out
          buttons it carried already exist on the settings hub — so removing it
          lost no action, only the repetition. */}
      <div className="brutal-card brutal-card-hero relative rounded-[16px] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          {displayProfileImage && (unifiedIdentity.photo || profileData?.image) ? (
            <div data-private="identity" className="privacy-photo shrink-0">
              <img
                loading="lazy"
                decoding="async"
                src={unifiedIdentity.photo || profileData.image}
                alt="Profile"
                className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl object-cover shadow-sm ring-2 ring-border-ink border-2 border-border-ink"
              />
            </div>
          ) : (
            <div
              aria-hidden
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] border-3 border-border-ink bg-ochre font-display text-2xl font-bold text-obsidian shadow-brutal-sm sm:h-18 sm:w-18"
            >
              {/* Initials from the name (it showed "2", the first digit of the
                  registration number, when no nickname was set). */}
              {(() => {
                const name = resolvedFriendlyName || unifiedIdentity.name || "";
                const letters = name
                  .split(/\s+/)
                  .filter((w) => /^[A-Za-z]/.test(w))
                  .map((w) => w[0].toUpperCase());
                return letters.length ? letters.slice(0, 2).join("") : "ST";
              })()}
            </div>
          )}
          <div className={TEXT_BLOCK}>
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={tempFriendlyName}
                  onChange={(e) => setTempFriendlyName(e.target.value)}
                  placeholder="Preferred name..."
                  className="px-3 py-1.5 text-sm font-bold border-2 border-border-ink bg-surface rounded-xl text-text-heading focus:outline-none focus:ring-2 focus:ring-border-ink"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setFriendlyName(tempFriendlyName);
                      setIsEditingName(false);
                    }
                  }}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    setFriendlyName(tempFriendlyName);
                    setIsEditingName(false);
                  }}
                  className="bg-primary hover:brightness-110 text-primary-foreground py-1.5 h-auto rounded-xl"
                >
                  Save
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1
                  data-private="identity"
                  className="text-xl sm:text-2xl font-bold text-text-heading font-outfit tracking-tight truncate"
                >
                  {resolvedDisplayName}
                </h1>
                <button
                  onClick={() => setIsEditingName(true)}
                  className="p-1 rounded-lg text-text-muted text-primary hover:brightness-95 transition-colors cursor-pointer"
                  title="Edit Preferred Name"
                  aria-label="Edit preferred name"
                >
                  <Edit3 size={14} />
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-text-muted font-medium">
              <span
                data-private="id"
                className="px-2 py-0.5 rounded-md bg-surface-secondary font-mono text-xs font-bold text-text-primary"
              >
                {resolvedUsername}
              </span>
              {(unifiedIdentity.programme || profileData?.branch) && (
                <span
                  title={unifiedIdentity.programme || profileData.branch}
                  className="truncate max-w-[200px] sm:max-w-none"
                >
                  {unifiedIdentity.programme || profileData.branch}
                </span>
              )}
              {unifiedIdentity.school && (
                <span className="px-2 py-0.5 rounded-md bg-surface-secondary text-xs font-semibold text-text-muted">
                  {unifiedIdentity.school}
                </span>
              )}
              {profileData?.isHosteller !== undefined && (
                <span className="px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground font-semibold text-xs">
                  {profileData.isHosteller ? "Hosteller" : "Day Scholar"}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {creds && (
        <>
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted px-1">
              Academic & Identity Status
            </h3>
            <ProfileStatusCards creds={creds} refreshKey={refreshKey} onCardClick={handleCardClick} />
          </div>

          <AcknowledgementCards creds={creds} refreshKey={refreshKey} />

          {profileImages?.proctor && (
            <div className="bg-surface rounded-2xl border-2 border-border-ink p-5 sm:p-6 space-y-4 shadow-2xs">
              <h3 className="font-display text-base font-bold uppercase text-text-heading">
                Faculty Mentors & Leadership
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    role: "Proctor",
                    photo: profileImages.proctor.photoBase64,
                    details: profileImages.proctor.details || {},
                  },
                  ...(profileImages.hodDean?.people?.map((p: any) => ({
                    role: p.role,
                    photo: p.photoBase64,
                    details: p.details || {},
                  })) || []),
                ].map((person, idx) => (
                  <div
                    key={idx}
                    className="bg-surface-secondary p-4 sm:p-5 rounded-2xl border-2 border-border-ink flex items-start gap-4"
                  >
                    {person.photo ? (
                      <img
                        src={person.photo}
                        alt={person.details.name ? `${person.details.name} portrait` : "Faculty mentor portrait"}
                        loading="lazy"
                        decoding="async"
                        className="w-14 h-14 rounded-2xl object-cover shadow-xs border-2 border-border-ink shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center shadow-xs shrink-0">
                        <User size={24} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-label text-xs font-bold text-primary block mb-0.5">{person.role}</span>
                      <p className="font-bold text-sm text-text-heading truncate font-outfit">
                        {person.details.name || "N/A"}
                      </p>
                      {person.details.designation && (
                        <p className="text-xs text-text-muted truncate mt-0.5">{person.details.designation}</p>
                      )}
                      <div className="mt-3 space-y-1 text-xs text-text-muted border-t border-border-ink pt-2">
                        {Object.entries(person.details)
                          .filter(([k]) => k !== "name" && k !== "designation")
                          .map(([k, val]) => (
                            <div key={k} className="truncate text-xs">
                              <span className="capitalize font-semibold text-text-muted">
                                {k.replace(/([A-Z])/g, " $1").trim()}:{" "}
                              </span>
                              <span className="font-medium text-text-primary">{String(val)}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Personal Info Grid */}
      <div className="bg-surface rounded-2xl border-2 border-border-ink p-5 sm:p-6 space-y-6 shadow-2xs">
        {[
          unifiedIdentity.school,
          unifiedIdentity.programme,
          unifiedIdentity.campus,
          unifiedIdentity.email,
          unifiedIdentity.phone,
          profileData?.nativeLanguage,
          profileData?.nationality,
          profileData?.community,
          profileData?.aadharNumber,
          profileData?.mobileNumber,
        ].some(Boolean) && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-bold uppercase text-text-heading">Personal Information</h3>
              <p className="text-xs text-text-muted">Official profile records retrieved from university portal</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 text-sm">
              {[
                ["School", unifiedIdentity.school || profileData?.school],
                ["Programme", unifiedIdentity.programme || profileData?.branch || profileData?.programme],
                ["Campus", unifiedIdentity.campus || profileData?.campus],
                ["Native Language", profileData?.nativeLanguage],
                ["Native State", profileData?.nativeState],
                ["Nationality", profileData?.nationality],
                ["Community", profileData?.community],
                ["Religion", profileData?.religion],
                ["Caste", profileData?.caste],
                ["Physically Challenged", profileData?.physicallyChallenged],
                ["Mobile Number", unifiedIdentity.phone || profileData?.mobileNumber],
                ["Email", unifiedIdentity.email || profileData?.email],
                ["Friend Mobile", profileData?.friendMobileNumber],
                ["Aadhar Number", profileData?.aadharNumber],
                ["Blood Group", unifiedIdentity.bloodGroup || profileData?.bloodGroup],
                [
                  "Hostel Status",
                  profileData?.isHosteller
                    ? `${hostelInfo?.blockName || "Hostel"} - Room ${hostelInfo?.roomNo || "N/A"}`
                    : "Day Scholar",
                ],
              ]
                .filter(([, v]) => v)
                .map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="p-3.5 rounded-2xl bg-surface-secondary border-2 border-border-ink space-y-1"
                  >
                    <p className="font-label text-xs font-bold text-text-muted">{String(label)}</p>
                    <p
                      data-private="identity"
                      className="font-bold text-xs sm:text-sm text-text-primary break-words font-outfit"
                    >
                      {String(val)}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {(profileData?.currentAddress || profileData?.permanentAddress) && (
          <div className="space-y-4 border-t border-border-ink pt-5">
            <div>
              <h3 className="font-display text-base font-bold uppercase text-text-heading">Address Records</h3>
              <p className="text-xs text-text-muted">Registered residential and communication addresses</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {profileData.currentAddress && (
                <div className="bg-surface-secondary p-4 sm:p-5 rounded-2xl border-2 border-border-ink space-y-3">
                  <p className="font-label text-xs font-bold text-primary">Current Address</p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {Object.entries(profileData.currentAddress)
                      .filter(([, v]) => v)
                      .map(([k, val]) => (
                        <div key={k}>
                          <p className="text-xs text-text-muted capitalize mb-0.5">{k}</p>
                          <p className="font-bold text-text-primary break-words">{String(val)}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
              {profileData.permanentAddress && (
                <div className="bg-surface-secondary p-4 sm:p-5 rounded-2xl border-2 border-border-ink space-y-3">
                  <p className="font-label text-xs font-bold text-primary">Permanent Address</p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {Object.entries(profileData.permanentAddress)
                      .filter(([, v]) => v)
                      .map(([k, val]) => (
                        <div key={k}>
                          <p className="text-xs text-text-muted capitalize mb-0.5">{k}</p>
                          <p className="font-bold text-text-primary break-words">{String(val)}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // 2. VTOP Credentials & Security Section
  const renderCredentialsContent = () => (
    <div className="space-y-6">
      {/* Stored logins — editable, on this device */}
      <div className="space-y-3">
        <SectionHeader icon={Shield} title="Your logins" />
        <p className="px-1 -mt-1 text-xs leading-relaxed text-text-muted font-medium">
          {privateSignIn
            ? "Saved encrypted on this device so you stay signed in. When you sign in or sync, your passwords are encrypted here and only VIT can open them."
            : "Saved encrypted on this device so you stay signed in. When you sign in or sync, they are sent to VTOP through the AmazeCC server, which does not keep them."}
        </p>
        <PrivateSignInOption />
        <div className={TILE_CARD}>
          <p className="text-sm font-bold text-text-heading font-outfit tracking-tight mb-3">VTOP</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-label text-xs font-bold text-text-muted block">VTOP username</span>
              <input
                type="text"
                value={changedUsername}
                onChange={(e) => setChangedUsername(e.target.value)}
                className={FIELD_INPUT}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-xs font-bold text-text-muted block">VTOP password</span>
              <span className="relative block">
                <input
                  type={showAppPassword ? "text" : "password"}
                  value={changedPassword}
                  onChange={(e) => setChangedPassword(e.target.value)}
                  className={`${FIELD_INPUT} pr-10`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    setShowAppPassword(!showAppPassword);
                  }}
                  title={showAppPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-muted p-1 cursor-pointer"
                >
                  {showAppPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </span>
            </label>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => {
                setPassword([changedUsername, changedPassword]);
                setVtopSaved(true);
                window.setTimeout(() => setVtopSaved(false), 2500);
              }}
              disabled={!changedUsername || !changedPassword}
              className={`${ACTION_BUTTON} bg-primary text-primary-foreground`}
            >
              <Save className="w-4 h-4" aria-hidden />
              <span role="status">{vtopSaved ? "Saved" : "Save VTOP login"}</span>
            </button>
          </div>
        </div>
        <div className={TILE_CARD}>
          <p className="text-sm font-bold text-text-heading font-outfit tracking-tight mb-3">LMS</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-label text-xs font-bold text-text-muted block">LMS username</span>
              <input
                type="text"
                value={lmsUsername}
                onChange={(e) => setLmsUsername(e.target.value)}
                placeholder="e.g. 22BCE1234"
                className={FIELD_INPUT}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-xs font-bold text-text-muted block">LMS password</span>
              <span className="relative block">
                <input
                  type={showLmsPassword ? "text" : "password"}
                  value={lmsPassword}
                  onChange={(e) => setLmsPassword(e.target.value)}
                  className={`${FIELD_INPUT} pr-10`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    setShowLmsPassword(!showLmsPassword);
                  }}
                  title={showLmsPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-muted p-1 cursor-pointer"
                >
                  {showLmsPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </span>
            </label>
          </div>

          <div className="mt-4">
            <button type="button" onClick={saveLms} className={`${ACTION_BUTTON} bg-surface text-text-primary`}>
              <Save className="w-4 h-4" aria-hidden />
              <span role="status">{lmsSaved ? "Saved" : "Save LMS login"}</span>
            </button>
          </div>
          <p className="mt-3 text-xs text-text-secondary dark:text-text-muted font-medium">
            Used for your assignments and course materials. AmazeCC reloads once after you save.
          </p>
        </div>
      </div>

      <div className={TILE_CARD}>
        <p className="text-sm font-bold text-text-heading font-outfit tracking-tight mb-3">Koha library</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">Card number</span>
            <input
              type="text"
              value={kohaCard}
              onChange={(e) => setKohaCard(e.target.value)}
              placeholder="e.g. 22BCE1234"
              className={FIELD_INPUT}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">Library password</span>
            <input
              type="password"
              value={kohaPassword}
              onChange={(e) => setKohaPassword(e.target.value)}
              placeholder="Library password"
              className={FIELD_INPUT}
            />
          </label>
        </div>
        <div className="mt-4">
          <GhostButton onClick={saveKoha} title="Save library credentials">
            <Save className="w-3.5 h-3.5" />
            {kohaSaved ? "Saved!" : "Save library credentials"}
          </GhostButton>
        </div>
      </div>
      {/* Linked portal accounts */}
      <div className="space-y-3">
        <SectionHeader
          icon={Key}
          title="Other VIT accounts"
          count={credAccounts.length}
          right={
            <GhostButton onClick={handleRefreshCreds} title="Refresh this list">
              <RefreshCcw className={`w-3.5 h-3.5 ${refreshingCreds ? "animate-spin" : ""}`} />
              {refreshingCreds ? "Refreshing" : "Refresh"}
            </GhostButton>
          }
        />

        <p className="px-1 -mt-1 text-sm leading-relaxed text-text-muted">
          VTOP lists these for you, with their default passwords. If you still use a default password, change it.
        </p>

        {credAccounts.length === 0 ? (
          <EmptyPanel
            icon={<Key className="w-7 h-7" />}
            tone="indigo"
            variant="dashed"
            title="No accounts yet"
            description="VTOP keeps a list of your other VIT logins. Get it once and it stays on this device."
            action={
              <button
                type="button"
                onClick={handleRefreshCreds}
                disabled={refreshingCreds}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCcw className={`h-4 w-4 ${refreshingCreds ? "animate-spin" : ""}`} />
                Get the list
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {credAccounts.map((row: any, idx: number) => {
              const accountName = row.account || "Portal Account";
              const userName = row.username || "";
              const pass = row.password || row.defaultCredentials || "";
              const url = row.url || "";

              return (
                <div key={idx} className={`${TILE_CARD} space-y-3`}>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-9 w-9 shrink-0 rounded-xl border flex items-center justify-center ${TONE_ICON_TILE.indigo}`}
                    >
                      <User className="w-4 h-4" />
                    </span>
                    <p className="text-sm font-bold text-text-heading truncate font-outfit tracking-tight flex-1 min-w-0">
                      {accountName}
                    </p>
                    {userName && (
                      <IconButton title="Copy username" onClick={() => copyToClipboard(userName)}>
                        <Copy className="w-3.5 h-3.5" />
                      </IconButton>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <KeyValue
                      label="Username"
                      value={userName || "—"}
                      valueClassName="font-mono text-xs truncate block"
                    />
                    {pass && (
                      <div className="flex items-stretch gap-2">
                        <div className="flex-1 min-w-0">
                          <KeyValue
                            label="Password"
                            value={showPasswords[idx] ? pass : "••••••••"}
                            valueClassName="font-mono text-xs truncate block"
                          />
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <IconButton
                            title={showPasswords[idx] ? "Hide password" : "Show password"}
                            onClick={() => void toggleShow(idx)}
                          >
                            {showPasswords[idx] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </IconButton>
                          <IconButton title="Copy password" onClick={() => void copyPassword(pass)}>
                            <Copy className="w-3.5 h-3.5" />
                          </IconButton>
                        </div>
                      </div>
                    )}
                  </div>

                  {url && url !== "-" && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-xs text-primary hover:underline font-medium truncate"
                    >
                      {url}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SettingBox name="Sign out" icon={LogOut} tone="red" note="Both remove your saved logins from this device.">
        <SettingLink
          title="Sign out, keep my data"
          hint="Tasks, plans and settings stay here for next time."
          onClick={() => setForgetConfirmOpen(true)}
        />
        <SettingLink
          danger
          title="Sign out and clear everything"
          hint="Also removes tasks, plans and synced data. Only your theme is kept."
          onClick={handleLogOutRequest}
        />
      </SettingBox>
    </div>
  );

  const renderDesignUxContent = () => {
    const resolved = resolvedSettingsScreen;
    const enabled = resolved?.enabledFeatures.includes("design-system") ?? true;
    const screenUxOptions = (slot: UxSlotKind) => [
      { value: "__global__", label: "Use global" },
      ...uxPatternOptionsForSlot(defaultUiEngineRegistry, slot),
    ];
    const resolvedSidebarUx = resolveUxPattern(engineConfig, "sidebar", {
      screenId: featureScreenId,
      fallback: "sidebar.rounded",
      registry: defaultUiEngineRegistry,
    });
    const resolvedMobileNavUx = resolveUxPattern(engineConfig, "mobile-nav", {
      screenId: featureScreenId,
      fallback: "mobile-nav.rounded",
      registry: defaultUiEngineRegistry,
    });
    const resolvedDialogUx = resolveUxPattern(engineConfig, "dialog", {
      screenId: featureScreenId,
      fallback: "dialog.default",
      registry: defaultUiEngineRegistry,
    });
    const resolvedFeedbackUx = resolveUxPattern(engineConfig, "feedback", {
      screenId: featureScreenId,
      fallback: "feedback.default",
      registry: defaultUiEngineRegistry,
    });
    return (
      <div className="space-y-6">
        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-5">
          <div>
            <h3 className="text-sm font-extrabold text-text-heading font-outfit">App experience</h3>
            <p className={TEXT_META}>
              Choose a complete shell and visual language. Your data and feature screens stay shared.
            </p>
          </div>
          {enabled ? (
            <fieldset aria-describedby="design-system-choice-help" className="min-w-0 space-y-3">
              <legend className="sr-only">Choose the app experience</legend>
              <div>
                <p className="text-sm font-bold text-text-primary">Choose your app experience</p>
                <p id="design-system-choice-help" className={TEXT_META}>
                  The selected shell and visual language change together, while your app features remain available.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {listShellExperiences().map((experience) => {
                  const selected = experience.designSystemId === designSystemId;
                  return (
                    <label
                      key={experience.shellId}
                      className={`flex min-w-0 items-start gap-3 rounded-xl border p-4 transition-colors cursor-pointer ${
                        selected
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "border-border-muted bg-surface hover:bg-surface-secondary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="app-design-system"
                        value={experience.designSystemId}
                        checked={selected}
                        onChange={() => setDesignSystemId(experience.designSystemId)}
                        className={`mt-1 h-4 w-4 shrink-0 accent-primary ${FOCUS_RING}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-text-primary">{experience.label}</span>
                          {selected ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                              <Check size={13} aria-hidden="true" />
                              Selected
                            </span>
                          ) : null}
                        </span>
                        <span className={`mt-1 block text-sm leading-relaxed ${TEXT_META}`}>
                          {experience.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-secondary/60 border border-border-muted">
            <div>
              <p className="text-sm font-bold text-text-primary">Font preset</p>
              <p className={TEXT_META}>Switch the app font style (applies globally).</p>
            </div>
            <SelectField
              value={fontPreset}
              onChange={(val) => setFontPreset(val as FontPresetId)}
              options={FONT_PRESETS.map((f) => ({ value: f.id, label: f.label }))}
              className="shrink-0"
            />
          </div>
          <div className="p-3.5 rounded-xl bg-surface-secondary/60 border border-border-muted space-y-3">
            <div>
              <p className="text-sm font-bold text-text-primary">Component UX variants</p>
              <p className={TEXT_META}>
                Per-design component choices (active: <span className="font-semibold">{designSystemId}</span>).
              </p>
            </div>
            {listKnownFeatures()
              .filter((f) => f.variants && f.variants.length > 0)
              .map((f) => {
                const current = (featureDecisions[f.id]?.variant ??
                  f.defaultVariant ??
                  f.variants?.[0]?.value ??
                  "") as string;
                const enabledFeature = (featureDecisions[f.id]?.enabled ?? f.defaultEnabled) as boolean;
                return (
                  <div key={f.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">{f.label}</p>
                      <p className="text-[11px] text-text-muted">{f.description}</p>
                    </div>
                    <SelectField
                      value={current}
                      onChange={(val) => {
                        setFeatureDecisionState(f.id, { enabled: enabledFeature, variant: val }, designSystemId);
                      }}
                      options={(f.variants ?? []).map((v) => ({ value: v.value, label: v.label }))}
                      className="shrink-0"
                    />
                  </div>
                );
              })}
          </div>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">Design &amp; UX overrides</h3>
              <p className={TEXT_META}>
                Reset provider, component, variant, UX, design-system, screen, and component-slot overrides to the
                active design system defaults. Your design system, theme, and font preset stay as they are.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEngineConfig((prev) => resetDesignUxOverrides(prev));
                setDesignUxResetStatus("Overrides reset to design-system defaults.");
              }}
              disabled={!hasDesignUxOverrides(engineConfig)}
              className="shrink-0 rounded-xl border border-border-muted bg-surface px-3 py-2 text-xs font-bold text-text-primary disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Reset Design &amp; UX overrides
            </button>
          </div>
          {designUxResetStatus ? (
            <p role="status" className="text-[11px] text-text-muted">
              {designUxResetStatus}
            </p>
          ) : null}
        </div>

        {resolved?.enabledFeatures.includes("status-page") ? <StatusPanel /> : null}
        {resolved?.enabledFeatures.includes("app-lock") ? <AppLockPanel /> : null}

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                Screen design system override (engine)
              </h3>
              <p className={TEXT_META}>
                Optional per-screen DS override (engine config). Leave as ?Use global? for normal behavior.
              </p>
            </div>
            <SelectField
              value={engineConfig.screens?.[featureScreenId]?.designSystem || "__global__"}
              onChange={(val) =>
                setEngineConfig((prev) =>
                  setScreenDesignSystem(prev, featureScreenId, val === "__global__" ? undefined : val),
                )
              }
              options={[
                { value: "__global__", label: "Use global" },
                ...listDesignSystems().map((s) => ({ value: s.id, label: s.label })),
              ]}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>. Global DS and other
            overrides remain intact.
          </p>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                Screen UX pattern override (engine)
              </h3>
              <p className={TEXT_META}>
                Optional per-screen sidebar UX pattern override (engine config). Leave as “Use global” for normal
                behavior.
              </p>
            </div>
            <SelectField
              value={engineConfig.screens?.[featureScreenId]?.ux?.sidebar || "__global__"}
              onChange={(val) =>
                setEngineConfig((prev) =>
                  setScreenUxOverride(prev, featureScreenId, "sidebar", val === "__global__" ? undefined : val),
                )
              }
              options={screenUxOptions("sidebar")}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
          <p
            className="text-[11px] text-text-muted"
            data-ux-slot="sidebar"
            data-ux-source={resolvedSidebarUx.source}
          >{`Effective: ${resolvedSidebarUx.value} (source: ${resolvedSidebarUx.source})`}</p>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                Screen mobile-nav UX pattern override (engine)
              </h3>
              <p className={TEXT_META}>
                Optional per-screen mobile-nav UX pattern override (engine config). Leave as “Use global” for normal
                behavior.
              </p>
            </div>
            <SelectField
              value={engineConfig.screens?.[featureScreenId]?.ux?.["mobile-nav"] || "__global__"}
              onChange={(val) =>
                setEngineConfig((prev) =>
                  setScreenUxOverride(prev, featureScreenId, "mobile-nav", val === "__global__" ? undefined : val),
                )
              }
              options={screenUxOptions("mobile-nav")}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
          <p
            className="text-[11px] text-text-muted"
            data-ux-slot="mobile-nav"
            data-ux-source={resolvedMobileNavUx.source}
          >{`Effective: ${resolvedMobileNavUx.value} (source: ${resolvedMobileNavUx.source})`}</p>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                Screen dialog UX pattern override (engine)
              </h3>
              <p className={TEXT_META}>
                Optional per-screen engine UX pattern override. Leave as “Use global” for normal behavior.
              </p>
            </div>
            <SelectField
              value={engineConfig.screens?.[featureScreenId]?.ux?.["dialog"] || "__global__"}
              onChange={(val) =>
                setEngineConfig((prev) =>
                  setScreenUxOverride(prev, featureScreenId, "dialog", val === "__global__" ? undefined : val),
                )
              }
              options={screenUxOptions("dialog")}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
          <p
            className="text-[11px] text-text-muted"
            data-ux-slot="dialog"
            data-ux-source={resolvedDialogUx.source}
          >{`Effective: ${resolvedDialogUx.value} (source: ${resolvedDialogUx.source})`}</p>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                Screen feedback UX pattern override (engine)
              </h3>
              <p className={TEXT_META}>
                Optional per-screen engine UX pattern override. Leave as “Use global” for normal behavior.
              </p>
            </div>
            <SelectField
              value={engineConfig.screens?.[featureScreenId]?.ux?.["feedback"] || "__global__"}
              onChange={(val) =>
                setEngineConfig((prev) =>
                  setScreenUxOverride(prev, featureScreenId, "feedback", val === "__global__" ? undefined : val),
                )
              }
              options={screenUxOptions("feedback")}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
          <p
            className="text-[11px] text-text-muted"
            data-ux-slot="feedback"
            data-ux-source={resolvedFeedbackUx.source}
          >{`Effective: ${resolvedFeedbackUx.value} (source: ${resolvedFeedbackUx.source})`}</p>
        </div>

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-text-heading font-outfit">
              Component variant override (engine)
            </h3>
            <p className={TEXT_META}>
              Override button/badge variant for selected screen (engine config). Precedence: component slot &gt; screen
              &gt; DS/global.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(["button", "badge"] as const).map((contract) => {
              const val = engineConfig.screens?.[featureScreenId]?.variants?.[contract] || "__default__";
              const opts =
                contract === "button"
                  ? ["__default__", "default", "secondary", "outline", "ghost", "destructive", "link"]
                  : ["__default__", "default", "secondary", "outline", "destructive"];
              return (
                <div key={contract} className="space-y-1">
                  <p className="text-xs font-semibold text-text-primary capitalize">
                    {contract} variant ({featureScreenId})
                  </p>
                  <SelectField
                    value={val}
                    onChange={(next) =>
                      setEngineConfig((prev) =>
                        setScreenVariantOverride(
                          prev,
                          featureScreenId,
                          contract,
                          next === "__default__" ? undefined : next,
                        ),
                      )
                    }
                    options={opts.map((o) => ({ value: o, label: o === "__default__" ? "Use default" : o }))}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <UiEngineRegistryPanel />
        <MixedProviderProof />

        <div className="bg-surface rounded-2xl border border-border-muted p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-text-heading font-outfit">Per-screen feature decisions</h3>
              <p className={TEXT_META}>
                Enable/disable features for active design system (
                <span className="font-semibold">{designSystemId}</span>).
              </p>
            </div>
            <SelectField
              value={featureScreenId}
              onChange={(val) => setFeatureScreenId(val as ScreenId)}
              options={listScreens().map((s) => ({ value: s.id, label: s.label }))}
              className="shrink-0"
            />
          </div>
          <div className="space-y-2">
            {(resolveScreen(featureScreenId, designSystemId, featureDecisions)?.features ?? []).map((featureId) => {
              const def = getFeatureDef(featureId);
              const enabled = (featureDecisions[featureId]?.enabled ?? def?.defaultEnabled ?? true) as boolean;
              const variant = featureDecisions[featureId]?.variant ?? def?.defaultVariant;
              return (
                <div
                  key={featureId}
                  className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-surface-hover/60"
                >
                  <div>
                    <p className="text-xs font-semibold text-text-primary">{def?.label ?? featureId}</p>
                    {def?.description ? <p className="text-[11px] text-text-muted">{def.description}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {def?.variants?.length ? (
                      <SelectField
                        value={(variant as string) || def.defaultVariant || def.variants[0].value}
                        onChange={(val) =>
                          setFeatureDecisionState(featureId, { enabled, variant: val }, designSystemId)
                        }
                        options={def.variants.map((v) => ({ value: v.value, label: v.label }))}
                        className="shrink-0 min-w-[140px]"
                      />
                    ) : null}
                    <Switch
                      checked={enabled}
                      onCheckedChange={(checked) => {
                        setFeatureDecisionState(
                          featureId,
                          { enabled: checked, ...(variant ? { variant } : {}) },
                          designSystemId,
                        );
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-2 border-t border-border-muted space-y-2">
            <p className="text-xs font-bold text-text-primary">Extra features (per design system)</p>
            {listKnownFeatures()
              .filter((f) => f.extra)
              .map((f) => {
                const enabled = (featureDecisions[f.id]?.enabled ?? f.defaultEnabled) as boolean;
                const variant = featureDecisions[f.id]?.variant ?? f.defaultVariant;
                return (
                  <div key={f.id} className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">{f.label}</p>
                      <p className="text-[11px] text-text-muted">{f.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {f.variants?.length ? (
                        <SelectField
                          value={(variant as string) || f.defaultVariant || f.variants[0].value}
                          onChange={(val) => setFeatureDecisionState(f.id, { enabled, variant: val }, designSystemId)}
                          options={f.variants.map((v) => ({ value: v.value, label: v.label }))}
                          className="shrink-0 min-w-[140px]"
                        />
                      ) : null}
                      <Switch
                        checked={enabled}
                        onCheckedChange={(checked) => {
                          setFeatureDecisionState(
                            f.id,
                            { enabled: checked, ...(variant ? { variant } : {}) },
                            designSystemId,
                          );
                        }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    );
  };

  const renderAboutContent = () => (
    <AboutBody
      setActiveSubpage={(page) => {
        if (page === "changelog") setShowChangelog(true);
        else if (page === "hallOfFame") setShowHallOfFame(true);
        else if (page === "team") setShowTeam(true);
      }}
    />
  );

  const base = { settings, update: updateSetting };
  const getSectionContent = (id: SectionId) => {
    switch (id) {
      case "profile":
        return renderProfileContent();
      case "credentials":
        return renderCredentialsContent();
      case "preferences":
        return (
          <AppearanceSettings {...base} theme={theme === "light" ? "light" : "dark"} onTheme={handleThemeChange} />
        );
      case "design-ux":
        return renderDesignUxContent();
      case "home-privacy":
        return <HomePrivacySettings {...base} setSettings={setSettings} />;
      case "about":
        return renderAboutContent();
      case "academic":
        return (
          <SemesterSettings
            {...base}
            semester={currSemesterID}
            selectedSemester={selectedSemester}
            onSelectSemester={setSelectedSemester}
            onSwitchSemester={handleSaveSemester}
            residentialStatus={residentialStatus}
          />
        );
      case "sync":
        return <SyncSettings {...base} customModes={customSyncModes} onOpen={setScreen} />;
      case "sync-modes":
        return <CustomSyncSettings {...base} onChanged={setCustomSyncModes} onRun={onRunSyncMode} />;
      case "sync-skip":
        return <LeaveOutSettings />;
      case "navigation":
        return <BottomBarSettings {...base} />;
      case "notifications":
        return <NotificationSettings />;
      case "advanced":
        return <DataSettings syncValue={sectionSummary.sync.value} onOpen={setScreen} />;
      default:
        return null;
    }
  };

  /* ─────────────────────────────────────────────────────────────
     MAIN RENDER
  ───────────────────────────────────────────────────────────── */

  return (
    /*
     * This wrapper exists only to host the overlay modals below, and to clear
     * the mobile bottom nav. It deliberately carries no horizontal padding and
     * no max-width.
     *
     * It used to be `px-3 sm:px-6 md:px-8 max-w-6xl mx-auto`, wrapped around a
     * `PageShell` that is *already* `max-w-4xl mx-auto` — so the settings
     * content was inset twice: once by the wrapper's own padding, and again by
     * centring a narrower column inside a wider capped one. Every other page
     * in the app (Event Hub, Club Hub, Free Classrooms) is mounted with no
     * padding and no width cap, and lets `PageShell` own the column, so this
     * now does too.
     *
     * `pb-16 md:pb-0` is the same single-source idea vertically: `PageShell`
     * already supplies `md:pb-8`, so the wrapper only adds clearance where
     * `PageShell` has none — on a phone, where the bottom nav would otherwise
     * sit over the last row.
     */
    <div className="w-full pb-16 md:pb-0">
      {showChangelog && <ChangelogModal handleClose={() => setShowChangelog(false)} />}
      {showHallOfFame && <HallOfFameModal handleClose={() => setShowHallOfFame(false)} />}
      {showTeam && <TeamModal handleClose={() => setShowTeam(false)} />}
      {/* Footer Modals */}

      {/* Detail sheets — bottom sheets instead of the desktop Modal so the
          full list works the same on a phone (swipe-down, system back, no
          centered dialog). */}
      {activeModal === "ept" && creds && (
        <BottomSheet
          onClose={closeModal}
          overlayId="profile-ept-schedule"
          maxWidth="max-w-2xl"
          title="EPT Schedule"
          closeLabel="Close EPT schedule"
        >
          <div className="space-y-4 pb-2">
            {(() => {
              let w: any = null;
              try {
                w = JSON.parse(localStorage.getItem("cache_whoami") || "null");
              } catch {}
              const ept = w?.eptSchedule;
              if (!ept) return <p className="text-sm text-text-muted">No EPT schedule data available.</p>;
              const msg = ept.message || ept.messages?.warning || ept.messages?.success;
              const tables = Array.isArray(ept.tables) ? ept.tables : [];
              if (tables.length === 0 && msg) {
                return (
                  <div className="p-4 rounded-xl bg-warning-surface text-warning-foreground border border-border-ink text-sm font-medium">
                    {msg}
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {msg && (
                    <div className="p-3 rounded-xl bg-warning-surface text-warning-foreground border border-border-ink text-sm">
                      {msg}
                    </div>
                  )}
                  {tables.map((t: any, ti: number) => {
                    const headers = t.headers || (t.rows?.[0] ? Object.keys(t.rows[0]) : []);
                    return (
                      <div key={ti} className="rounded-xl border-2 border-border-ink overflow-hidden">
                        {t.caption && (
                          <div className="px-3 py-2 text-xs font-semibold bg-surface-secondary border-b border-border-ink">
                            {t.caption}
                          </div>
                        )}
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-surface-secondary">
                                {headers.map((h: string, i: number) => (
                                  <th
                                    key={i}
                                    className="px-3 py-2 text-left font-bold text-text-muted uppercase tracking-wider"
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border-ink ">
                              {(t.rows || []).map((row: any, ri: number) => (
                                <tr key={ri}>
                                  {headers.map((h: string, ci: number) => (
                                    <td key={ci} className="px-3 py-2 text-text-primary whitespace-nowrap">
                                      {row?.[h] ?? row?.[String(ci)] ?? "-"}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </BottomSheet>
      )}
      {activeModal === "reg" && creds && (
        <BottomSheet
          onClose={closeModal}
          overlayId="profile-reg-schedule"
          maxWidth="max-w-sm"
          title="Registration Schedule"
          closeLabel="Close registration schedule"
        >
          <div className="space-y-4 pb-2">
            <RegistrationModalContent creds={creds} onClose={closeModal} />
          </div>
        </BottomSheet>
      )}
      {activeModal === "bank" && creds && (
        <BottomSheet
          onClose={closeModal}
          overlayId="profile-bank-info"
          maxWidth="max-w-md"
          title="Bank Information"
          closeLabel="Close bank information"
        >
          <div className="space-y-4 pb-2">
            <BankDayStatusModal endpoint="bank-info" title="Bank Info" creds={creds} />
          </div>
        </BottomSheet>
      )}
      {activeModal === "day" && creds && (
        <BottomSheet
          onClose={closeModal}
          overlayId="profile-dayboarder"
          maxWidth="max-w-md"
          title="Dayboarder Information"
          closeLabel="Close dayboarder information"
        >
          <div className="space-y-4 pb-2">
            <BankDayStatusModal endpoint="dayboarder" title="Dayboarder Info" creds={creds} />
          </div>
        </BottomSheet>
      )}

      {forgetConfirmOpen && (
        <BottomSheet
          onClose={() => setForgetConfirmOpen(false)}
          overlayId="profile-forget-credentials"
          maxWidth="max-w-md"
          title="Forget logins and sign out?"
          subtitle="You will need to sign in again to sync."
          icon={<KeyRound className="w-5 h-5" />}
          accent="bg-warning-surface border-border-ink text-warning-foreground"
          closeLabel="Cancel"
        >
          <div className="space-y-4 pb-2">
            <div className="space-y-2 rounded-[10px] border-2 border-border-ink p-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">Removed</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-text-primary">
                <li>Saved VTOP, LMS, library and VITOL logins on this device</li>
                <li>The active VTOP and EventHub sessions</li>
              </ul>
            </div>
            <div className="space-y-2 rounded-[10px] border-2 border-border-ink p-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">Kept</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-text-primary">
                <li>Tasks, FFCS plans and friends</li>
                <li>Settings, theme and the cached timetable</li>
              </ul>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setForgetConfirmOpen(false)}
                className="min-h-11 cursor-pointer rounded-[10px] px-4 text-sm border-2 border-border-ink bg-surface font-mono font-bold uppercase tracking-[0.06em] text-text-primary shadow-brutal-sm brutal-press"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmForgetCredentials}
                className="min-h-11 cursor-pointer rounded-[10px] px-4 text-sm border-2 border-border-ink bg-coral font-mono font-bold uppercase tracking-[0.06em] text-obsidian shadow-brutal-sm brutal-press"
              >
                Forget logins and sign out
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      {/* ── Settings: one hub → section flow for every breakpoint ──────────
          One `PageShell` for the whole flow, so the header — eyebrow, title,
          subtitle, back button — is described in one place and a section is
          genuinely a subpage of this page rather than a sibling screen with a
          second copy of the same chrome. `onBack` is only passed off the hub,
          which is what makes the back button appear at all. System back walks
          the same way via the overlay stack, so the two cannot disagree. */}
      {/* The section on show, or null on the hub. Looked up once so the header
          below does not repeat the same `find` for its title and its subtitle. */}
      {(() => {
        // Sections and drill-downs both title the header, so the lookup has to
        // span both. Doing it once here is what stops the header below repeating
        // the same two `find`s.
        const sec = activeSection ? SECTIONS.find((s) => s.id === activeSection) : null;
        const drill = activeSection && !sec ? DRILLDOWNS[activeSection] : undefined;
        return (
          <PageShell
            title={sec?.label ?? drill?.label ?? "Settings"}
            subtitle={drill?.subtitle}
            onBack={screens.canGoBack ? screens.back : undefined}
          >
            <SubpageScreen id={screens.screen}>
              {activeSection === null ? (
                /* `space-y-6` is load-bearing here, not decoration.
                 *
                 * `PageShell`'s own `space-y-6` only separates the header from
                 * the screen body — `SubpageScreen` itself is a bare animated
                 * wrapper with no spacing utility, so its children default to
                 * zero gap. That left the search field flush against the first
                 * section row and the shortcuts button flush against the last
                 * one, and because `LIST_SHELL` draws dividers between its rows
                 * it read as those controls being *part* of the list rather than
                 * beside it. Same rhythm as the rest of the page. */
                <div className="space-y-6">
                  {/* Search lives here, on the hub, and only here. It drives
                      `filteredSections`, which is read exclusively by the hub
                      branch — a section renders `getSectionContent` and never
                      consults it. While this field sat in the page-level header
                      it appeared over every section too, where typing into it
                      appeared to do nothing. */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search settings"
                      aria-label="Search settings"
                      className={`${FIELD_INPUT} pl-9 pr-10`}
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 hit-expand p-1 text-text-muted hover:text-text-muted text-xs"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Cross-section search results, as the desktop rail used to do */}
                  {searchQuery.trim() ? (
                    <div className="space-y-8">
                      {filteredSections.map((sec) => (
                        <div key={sec.id} className="space-y-4">
                          <SectionHeader icon={sec.icon} title={sec.label} />
                          {getSectionContent(sec.id)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {/* Rows, not tiles — the same `ListShell` / row / `ListRowText` /
                  value + chevron shape the course sub-page's overview uses
                  (`CourseDetailSubpage.tsx`). The 2-up tile grid this replaced
                  forced a line-clamped subtitle per card, truncated every
                  category name to three words on a phone, and had nowhere to put
                  the current value. */}
                      {/* The empty `ListShell` is only rendered when there is something
                  to put in it — otherwise a search with no hits drew a bare
                  2px-bordered box above the "no match" panel. */}
                      {filteredSections.length > 0 ? (
                        <div className="space-y-5">
                          {(["Account", "App", "Study", "Data"] as const).map((group) => {
                            const rows = filteredSections.filter((sec) => (sec.group ?? "Data") === group);
                            if (rows.length === 0) return null;
                            return (
                              <section key={group} aria-label={group} className="space-y-2">
                                <p className="px-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                                  {group}
                                </p>
                                <ListShell>
                                  {rows.map((sec) => {
                                    const Icon = sec.icon;
                                    const summary = sectionSummary[sec.id];
                                    return (
                                      <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => screens.go(sec.id)}
                                        className={`${LIST_ROW} cursor-pointer active:bg-surface-secondary `}
                                      >
                                        <div
                                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${sec.iconBg} ${sec.iconColor}`}
                                        >
                                          <Icon className="w-5 h-5" />
                                        </div>
                                        <ListRowText
                                          title={sec.label}
                                          subtitle={sec.subtitle}
                                          titleTag="h3"
                                          titleTooltip={sec.label}
                                        />
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span
                                            className={cn(
                                              "text-sm font-bold font-outfit tracking-tight leading-none truncate max-w-24 sm:max-w-32",
                                              summary.tone === "emerald"
                                                ? "text-success-foreground"
                                                : summary.tone === "red"
                                                  ? "text-danger-foreground"
                                                  : summary.tone === "amber"
                                                    ? "text-warning-foreground"
                                                    : "text-text-primary",
                                            )}
                                          >
                                            {summary.value}
                                          </span>
                                          <ChevronRight className="w-4 h-4 text-text-muted" />
                                        </div>
                                      </button>
                                    );
                                  })}
                                </ListShell>
                              </section>
                            );
                          })}
                        </div>
                      ) : (
                        <EmptyPanel
                          icon={<Search className="h-7 w-7" />}
                          title="No settings match"
                          description={`Nothing matches "${searchQuery}". Try a different word.`}
                        />
                      )}

                      {/* Quick actions */}
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={onOpenShortcutsHelp}
                          className={`${ACTION_BUTTON} !hidden w-full bg-surface text-text-primary md:!inline-flex`}
                        >
                          <Keyboard className="h-4 w-4" aria-hidden />
                          Keyboard shortcuts
                        </button>
                        <button
                          onClick={handleLogOutRequest}
                          className={`${ACTION_BUTTON} w-full bg-danger-surface text-danger-foreground`}
                        >
                          <LogOut className="h-4 w-4" aria-hidden />
                          Sign out
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : activeSection === "storage" ? (
                <LocalStorageSubpage />
              ) : (
                getSectionContent(activeSection)
              )}
            </SubpageScreen>
          </PageShell>
        );
      })()}
    </div>
  );
}
