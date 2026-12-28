"use client";

import { syncEngine } from "@/lib/sync-engine";
import { updatePostHogPersonName } from "@/lib/posthog";
import { switchApiHost, hasBackupApi, getActiveApiUrl, BACKUP_API_URL, type ApiHostChoice } from "@/lib/fetch-utils";
import { getMountOrder, listMounts, preferMount, resetMountOrder, setMountOrder } from "@/lib/apis/registry";
import {
  X,
  Save,
  LogOut,
  Eye,
  EyeOff,
  User,
  Link2,
  ExternalLink,
  Database,
  Shield,
  ChevronRight,
  RefreshCcw,
  Sliders,
  Key,
  Search,
  Keyboard,
  Check,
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
  listDesignSystems,
  listScreens,
  listKnownFeatures,
  resolveScreen,
  getFeatureDef,
  FONT_PRESETS,
  type ScreenId,
  type FontPresetId,
} from "@/lib/designSystem";
import { listShellExperiences } from "@/lib/ui-engine/core/shells";
import {
  useDesignSystemId,
  useFeatureDecisions,
  useSetDesignSystem,
  useSetFeatureDecision,
  useResolvedScreen,
  useFontPreset,
  useSetFontPreset,
} from "@/lib/designSystem/useDesignSystem";
import StatusPanel from "../status/StatusPanel";
import AppLockPanel from "../security/AppLockPanel";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { UiEngineRegistryPanel } from "./UiEngineRegistryPanel";
import { MixedProviderProof } from "./MixedProviderProof";
import {
  EmptyPanel,
  GhostButton,
  IconButton,
  KeyValue,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  SegmentedControl,
  SelectField,
  StatTile,
  SubpageScreen,
  Switch,
} from "../shared/primitives";
// `TILE` was already dead here; `TILE_INTERACTIVE` went with the settings tile
// grid. `LIST_ROW` is the row shell the course overview uses for the same shape.
import {
  FIELD_INPUT,
  FOCUS_RING,
  FOCUS_RING_INSET,
  ICON_WELL,
  LIST_ROW,
  PRIMARY_BUTTON,
  STAT_GRID,
  TEXT_BLOCK,
  TILE_CARD,
  TONE_ICON_TILE,
} from "@/lib/uiTokens";
import { getAssetPath } from "@/lib/utils";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { getPinLabel } from "@/lib/navigation/registry";
import { parentOf } from "@/lib/settingsNav";
import { privacyCategories, setPrivacyMode } from "@/lib/privacyMode";
import { SECTIONS, DRILLDOWNS, type SectionId, type SettingsScreen } from "./settings/sections";
import { RegistrationModalContent, BankDayStatusModal } from "./ProfileModals";
import config from "../../../../config.json";
import PushNotificationManager from "./PushNotificationManager";
import PwaInstallCard from "../shared/PwaInstallCard";
import LocalStorageSubpage from "../footer/LocalStorageSubpage";
import ChangelogModal from "./ChangelogModal";
import LocalDataBackupCard from "./LocalDataBackupCard";
import SyncLogCard from "../shared/SyncLogCard";
import HallOfFameModal from "./HallOfFameModal";
import TeamModal from "./TeamModal";
import AboutBody from "./AboutBody";
import ProfileStatusCards from "../profile/ProfileStatusCards";
import AcknowledgementCards from "../profile/AcknowledgementCards";
import { useIsMobile } from "../shared";
import BottomSheet from "../shared/BottomSheet";
import { effectiveCellDensity } from "../timetable/useTimetableViewMode";
import SyncModeEditor, { SyncModeEditorContent } from "../shared/SyncModeEditor";
import SyncCadenceGuide from "../shared/SyncCadenceGuide";
import { listModes, loadCustomModes, resolveMode, type SyncMode } from "@/lib/sync-engine/sync-modes";
import { clearApiCache } from "../exams/GenericApiView";
import { useTheme } from "next-themes";

// Descriptive/meta copy sits at the caption step (14px). 12px is reserved for
// badges, eyebrows and keyboard keys; the shared token still names 12px, so
// this page uses its own 14px spelling instead of editing that token.
const TEXT_META = "text-sm text-text-secondary dark:text-text-muted";

export {
  SECTIONS,
  DRILLDOWNS,
  semesterLabel,
  type SectionConfig,
  type SectionId,
  type SettingsScreen,
} from "./settings/sections";

const COLOR_PALETTES = [
  { id: "default", label: "Default", swatches: ["#0ea5e9", "#ffffff", "#f8fafc"] },
  { id: "neonPink", label: "Neon Pink", swatches: ["#ff2bd6", "#ffffff", "#fff7fd"] },
  { id: "forest", label: "Forest", swatches: ["#059669", "#ffffff", "#f7fee7"] },
  { id: "rose", label: "Rose", swatches: ["#e11d48", "#ffffff", "#fff1f2"] },
  { id: "amber", label: "Amber", swatches: ["#d97706", "#ffffff", "#fffbeb"] },
  { id: "custom", label: "Custom", swatches: ["#0ea5e9", "#ffffff", "#f8fafc"] },
];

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
  reloadAllData,
  setReloadAllData,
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
  const isMobile = useIsMobile();
  // One navigation state for both breakpoints. `null` is the category hub;
  // anything else is that section's page. `mode` is the profile screen's
  // history key, so it decides whether we arrive deep-linked on a section
  // (credentials, from the app library) or on the hub.
  const initialSection: SectionId | null =
    mode === "credentials" || mode === "profile" || mode === "info" ? (mode === "info" ? "profile" : mode) : null;

  /**
   * Where "back" goes from here.
   *
   * Settings is a two-level tree â€” hub â†’ section â†’ drill-down â€” not a linear
   * chain of siblings. It was built on `useSubpageStack` with every screen as
   * its own entry, and that primitive walks the array backwards, so opening
   * "Appearance & Theme" (third in the list) made back go to "VTOP Credentials",
   * then "Student Profile", and only then the hub: every screen in the list got
   * a back step whether or not the reader had ever visited it.
   *
   * The primitive is right for the pages that *are* linear (Grade History's
   * overview â†’ insights â†’ subject), so it stays untouched and this keeps the same
   * call shape â€” `go`, `back`, `reset`, `isRoot`, `canGoBack`, `screen` â€” over the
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
  // hub, and only then falls through to Main's screen history â€” same order as
  // the in-app BackButton in PageShell.
  useOverlayBack("profile-section", !screens.isRoot, screens.back);

  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const resolvedUsername = unifiedIdentity.regNumber || username;
  const resolvedFriendlyName = friendlyName || unifiedIdentity.friendlyName;
  const resolvedDisplayName = resolvedFriendlyName || unifiedIdentity.name || resolvedUsername || "Student";

  const [selectedSemester, setSelectedSemester] = useState<string>(currSemesterID);
  const [appIcon, setAppIcon] = useState<string>("default");
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [tempFriendlyName, setTempFriendlyName] = useState<string>(resolvedFriendlyName || "");
  const [searchQuery, setSearchQuery] = useState("");
  const designSystemId = useDesignSystemId();
  const featureDecisions = useFeatureDecisions();
  const setDesignSystemId = useSetDesignSystem();
  const setFeatureDecisionState = useSetFeatureDecision();
  const resolvedSettingsScreen = useResolvedScreen("settings");
  const [featureScreenId, setFeatureScreenId] = useState<ScreenId>("settings");
  const fontPreset = useFontPreset();
  const setFontPreset = useSetFontPreset();

  /**
   * Which API host the app is pointed at.
   *
   * Derived from storage at mount rather than assumed, so the control shows the
   * real state after a reload â€” a custom URL is the strongest signal, then the
   * active key, and primary is the default. The backup option is only offered
   * when `hasBackupApi()` says it is a real, distinct mirror.
   */
  const [apiChoice, setApiChoice] = useState<ApiHostChoice>(() => {
    if (typeof window !== "undefined") {
      try {
        const custom = localStorage.getItem("amazecc_custom_api_url");
        if (custom) return "custom";
        const active = localStorage.getItem("amazecc_active_api_url");
        if (active === BACKUP_API_URL) return "backup";
      } catch {}
    }
    return "default";
  });

  const [customApiInput, setCustomApiInput] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("amazecc_custom_api_url") || "";
    }
    return "";
  });
  const [, setMountOrderState] = useState<string[]>(() => getMountOrder());

  const [profileData, setProfileData] = useState<any>(null);
  const [profileImages, setProfileImages] = useState<any>(null);
  const [hostelInfo, setHostelInfo] = useState<any>(null);

  // Modals & Credential States
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const closeModal = () => setActiveModal(null);
  // Destructive sign-out is confirmed explicitly: the sheet lists what goes and
  // what stays before the one-way action runs.
  const [forgetConfirmOpen, setForgetConfirmOpen] = useState(false);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!pinNotice) return;
    const id = window.setTimeout(() => setPinNotice(null), 2600);
    return () => window.clearTimeout(id);
  }, [pinNotice]);
  const confirmForgetCredentials = () => {
    setForgetConfirmOpen(false);
    handleForgetCredentials();
  };
  const handleCardClick = (id: string) => {
    setActiveModal(id);
    onCardClick?.(id);
  };

  const [showChangelog, setShowChangelog] = useState<boolean>(false);
  const [showHallOfFame, setShowHallOfFame] = useState<boolean>(false);
  // The About body is shared with the About tab, which offers three drill-downs.
  // Changelog and Hall of Fame were already reachable from here; the team page
  // was not, so it gets the same treatment rather than a dead row.
  const [showTeam, setShowTeam] = useState<boolean>(false);

  // Credentials Section States
  const [credData, setCredData] = useState<any>(null);
  const [, setCredLoading] = useState(true);
  const [changedUsername, setChangedUsername] = useState(username || "");
  const [changedPassword, setChangedPassword] = useState(Array.isArray(password) ? password[0] : password || "");
  const [showPasswords, setShowPasswords] = useState<Record<number, boolean>>({});
  const [showAppPassword, setShowAppPassword] = useState(false);
  const [refreshingCreds, setRefreshingCreds] = useState(false);
  const [kohaCard, setKohaCard] = useState("");
  const [kohaPassword, setKohaPassword] = useState("");
  const [kohaSaved, setKohaSaved] = useState(false);
  const [lmsUsername, setLmsUsername] = useState("");
  const [lmsPassword, setLmsPassword] = useState("");
  const [showLmsPassword, setShowLmsPassword] = useState(false);
  const [lmsSaved, setLmsSaved] = useState(false);
  const [modeEditorOpen, setModeEditorOpen] = useState(false);
  const [customSyncModes, setCustomSyncModes] = useState<SyncMode[]>(() => loadCustomModes());

  // `resolvedTheme` is the theme actually rendered â€” `theme` is undefined until
  // next-themes mounts, so reading it for a summary value would flash "Light"
  // at a dark-mode user on every first paint.
  const { theme, resolvedTheme, setTheme } = useTheme();

  const activePalette = settings?.colorPalette === "ocean" ? "neonPink" : settings?.colorPalette || "default";
  const customPalette = settings?.customPalette || {
    accent: "#0ea5e9",
    background: "#f8fafc",
    surface: "#ffffff",
  };
  const displayProfileImage = settings?.showProfilePhoto || mode === "info";

  const updateSetting = (key: string, value: any) => {
    setSettings((prev: any) => {
      const next = { ...prev, [key]: value };
      return next;
    });
  };

  /**
   * A density pick here counts like an in-grid pick: it stamps
   * `timetableDensityTouched`, so the choice beats the phone's compact default
   * everywhere from now on. Single-key `updateSetting` can't stamp two keys.
   */
  const setTimetableDensity = (value: "full" | "compact") => {
    setSettings((prev: any) => {
      const next = {
        ...prev,
        timetableCellDensity: value,
        timetableDensityTouched: true,
      };
      return next;
    });
  };

  const handleToggleAllSync = (enable: boolean) => {
    setSettings((prev: any) => {
      const next = {
        ...prev,
        syncAdditionalData: enable,
        syncExcRegistration: enable,
        syncMinorHonour: enable,
        syncCourseCompletion: enable,
        syncProfileData: enable,
      };
      return next;
    });
  };

  const updateCustomPalette = (key: "accent" | "background" | "surface", value: string) => {
    const nextPalette = { ...customPalette, [key]: value };
    setSettings((prev: any) => {
      const next = { ...prev, colorPalette: "custom", customPalette: nextPalette };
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

  const handleIconChange = (icon: string) => {
    setAppIcon(icon);
    localStorage.setItem("app-icon", icon);
    window.dispatchEvent(new Event("app-icon-changed"));
  };

  const applyApiChoice = (choice: ApiHostChoice, url?: string) => {
    switchApiHost(choice, url);
    setApiChoice(choice);
    // Keep registry priority in sync with legacy host switch.
    if (choice === "default") {
      preferMount("legacy");
      setMountOrderState(getMountOrder());
    }
    if (choice === "backup") {
      preferMount("hono");
      setMountOrderState(getMountOrder());
    }
  };

  const saveCustomApiUrl = () => {
    const url = customApiInput.trim();
    if (!url) return;
    applyApiChoice("custom", url);
  };

  const handleResetCache = () => {
    if (confirm("Are you sure you want to reset all cached data? You will need to log in again.")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  const handleExportSettings = () => {
    const data = {
      settings: localStorage.getItem("settings"),
      appIcon: localStorage.getItem("app-icon"),
      friendlyName: localStorage.getItem("friendlyName"),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "amazecc-settings-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSettings = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event: any) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (parsed.settings) localStorage.setItem("settings", parsed.settings);
          if (parsed.appIcon) localStorage.setItem("app-icon", parsed.appIcon);
          if (parsed.friendlyName) localStorage.setItem("friendlyName", parsed.friendlyName);
          window.location.reload();
        } catch (err) {
          alert("Invalid settings backup file.");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  useEffect(() => {
    setKohaCard(localStorage.getItem("koha_card") || "");
    setKohaPassword(localStorage.getItem("koha_password") || "");
    try {
      setLmsUsername(localStorage.getItem("moodle_username") || "");
      setLmsPassword(localStorage.getItem("moodle_password") || "");
    } catch {}
  }, []);

  const saveKoha = () => {
    localStorage.setItem("koha_card", kohaCard);
    localStorage.setItem("koha_password", kohaPassword);
    setKohaSaved(true);
    setTimeout(() => setKohaSaved(false), 2000);
  };

  // Same persistence contract as `MoodleDisplay` and the Koha form above: the IDs
  // bucket plus the two dedicated keys the boot path reads. This page holds no IDs
  // state of its own, so â€” like `MoodleDisplay` â€” it reloads after saving rather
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

  const toggleShow = (idx: number) => setShowPasswords((p) => ({ ...p, [idx]: !p[idx] }));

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

    const applyWhoami = (w: any) => {
      if (w?.credentials || w?.ranks) {
        setCredData({ credentials: w.credentials || [], ranks: w.ranks || [] });
      }
    };

    if (refreshKey === 0) {
      try {
        const cached = localStorage.getItem("cache_whoami") || localStorage.getItem("cache_credentials");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.credentials || parsed?.ranks) {
            applyWhoami(parsed);
            setCredLoading(false);
            return;
          }
        }
      } catch {}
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
    setAppIcon(localStorage.getItem("app-icon") || "default");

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
          updatePostHogPersonName();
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
  const availableSections = useMemo(() => {
    return SECTIONS;
  }, []);

  /** Hub headings, in the order the settings groups should read. */
  const GROUP_ORDER = ["Account", "App", "Study", "Data"] as const;

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return availableSections;
    const q = searchQuery.toLowerCase().trim();
    return availableSections.filter(
      (s) =>
        s.label.toLowerCase().includes(q) || s.subtitle.toLowerCase().includes(q) || s.id.toLowerCase().includes(q),
    );
  }, [availableSections, searchQuery]);

  /**
   * The one value that summarises each section, shown on the right of its hub
   * row â€” the same slot the course overview fills with a grade or a test count.
   *
   * Without it a settings row is a label, a subtitle and a chevron, which says
   * nothing about what is currently set. With it you can read the term, the
   * theme, the sync cadence and the sign-in state without opening a section.
   */
  const sectionSummary = useMemo((): Record<SectionId, { value: string; tone?: "emerald" | "amber" | "red" }> => {
    const sync = settings?.autoSyncInterval || "off";
    return {
      profile: { value: unifiedIdentity.programme || profileData?.branch || "â€”" },
      credentials: isLoggedIn ? { value: "Active", tone: "emerald" } : { value: "Signed out", tone: "red" },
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
      "home-privacy": { value: privacyCategories(settings).length ? "Private" : "Off" },
      academic: { value: currSemesterID ? formatSemesterName(currSemesterID) : "â€”" },
      sync: {
        value: sync === "off" ? "Manual" : sync === "15m" ? "15 min" : sync === "30m" ? "30 min" : "1 hour",
      },
      "sync-modes": {
        value: `${resolveMode(settings?.defaultSyncMode || "quarterly", customSyncModes)?.label ?? "Quarterly Sync"}${customSyncModes.length > 0 ? ` Â· ${customSyncModes.length} custom` : ""}`,
      },
      navigation: {
        value: `${(settings?.pinnedNavTabs ?? []).length} pinned`,
      },
      advanced: {
        value: apiChoice === "backup" ? "Mirror API" : apiChoice === "custom" ? "Custom API" : "Default API",
      },
      about: { value: "v3.2.0" },
    };
  }, [
    settings?.autoSyncInterval,
    settings?.defaultSyncMode,
    customSyncModes,
    settings?.pinnedNavTabs,
    isLoggedIn,
    theme,
    resolvedTheme,
    currSemesterID,
    profileData?.branch,
    unifiedIdentity.programme,
    apiChoice,
    designSystemId,
  ]);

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

  /* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     RENDER: Category Specific Setting Blocks
  â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  // 1. Student Info Section
  const renderProfileContent = () => (
    <div className="space-y-6">
      {/* Identity header. This was the page-level "Top Profile Summary Header
          Card" that sat above every settings screen â€” a photo, a name, a branch,
          a residential badge, two quick actions and the search field, all of it
          repeated over Appearance, Academic, Sync, Advanced and About.

          It belonged here. The name is also editable here, the photo obeys the
          same `showProfilePhoto` privacy switch, and the Shortcuts / Sign Out
          buttons it carried already exist on the settings hub â€” so removing it
          lost no action, only the repetition. */}
      <div className="relative p-5 sm:p-6 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          {displayProfileImage && (unifiedIdentity.photo || profileData?.image) ? (
            <img
              loading="lazy"
              decoding="async"
              src={unifiedIdentity.photo || profileData.image}
              alt="Profile"
              className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl object-cover shadow-sm ring-2 ring-indigo-500/20 border border-zinc-200 dark:border-zinc-800 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-black text-2xl shadow-sm shrink-0">
              {(resolvedFriendlyName ? resolvedFriendlyName[0] : (resolvedUsername || "A")[0]).toUpperCase()}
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
                  className="px-3 py-1.5 text-sm font-bold border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 h-auto rounded-xl"
                >
                  Save
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white font-outfit tracking-tight truncate">
                  {resolvedDisplayName}
                </h1>
                <button
                  onClick={() => setIsEditingName(true)}
                  className={`relative hit-expand p-1 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer ${FOCUS_RING} active:scale-95`}
                  title="Edit Preferred Name"
                  aria-label="Edit preferred name"
                >
                  <Edit3 size={14} />
                </button>
              </div>
            )}
            <div className={`flex flex-wrap items-center gap-2 mt-1 ${TEXT_META} font-medium`}>
              <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-bold text-zinc-700 dark:text-zinc-300">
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
                <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {unifiedIdentity.school}
                </span>
              )}
              {profileData?.isHosteller !== undefined && (
                <span className="px-2 py-0.5 rounded-md bg-info/10 text-info font-semibold text-xs">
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
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1">
              Academic & Identity Status
            </h3>
            <ProfileStatusCards creds={creds} refreshKey={refreshKey} onCardClick={handleCardClick} />
          </div>

          <AcknowledgementCards creds={creds} refreshKey={refreshKey} />

          {profileImages?.proctor && (
            <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">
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
                    className="bg-zinc-50/80 dark:bg-zinc-950/60 p-4 sm:p-5 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 flex items-start gap-4"
                  >
                    {person.photo ? (
                      <img
                        src={person.photo}
                        alt={person.details.name ? `${person.details.name} portrait` : "Faculty mentor portrait"}
                        loading="lazy"
                        decoding="async"
                        className="w-14 h-14 rounded-2xl object-cover shadow-xs border border-zinc-200 dark:border-zinc-800 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs shrink-0">
                        <User size={24} />
                      </div>
                    )}
                    <div className={TEXT_BLOCK}>
                      <span className="text-xs font-semibold uppercase tracking-wide text-info block mb-0.5">
                        {person.role}
                      </span>
                      <p className="font-extrabold text-sm text-zinc-900 dark:text-white truncate font-outfit">
                        {person.details.name || "N/A"}
                      </p>
                      {person.details.designation && (
                        <p className={`${TEXT_META} truncate mt-0.5`}>{person.details.designation}</p>
                      )}
                      <div
                        className={`mt-3 space-y-1 ${TEXT_META} border-t border-zinc-200/60 dark:border-zinc-800/60 pt-2`}
                      >
                        {Object.entries(person.details)
                          .filter(([k]) => k !== "name" && k !== "designation")
                          .map(([k, val]) => (
                            <div key={k} className="truncate text-sm">
                              <span className="capitalize font-semibold text-zinc-400 dark:text-zinc-500">
                                {k.replace(/([A-Z])/g, " $1").trim()}:{" "}
                              </span>
                              <span className="font-medium text-zinc-800 dark:text-zinc-200">{String(val)}</span>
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
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-6">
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
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Personal Information</h3>
              <p className={TEXT_META}>Official profile records retrieved from university portal</p>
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
                    className="p-3.5 rounded-2xl bg-zinc-50/80 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800 space-y-1"
                  >
                    <p className="text-xs font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                      {String(label)}
                    </p>
                    <p className="font-bold text-sm text-zinc-800 dark:text-zinc-200 break-words font-outfit">
                      {String(val)}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {(profileData?.currentAddress || profileData?.permanentAddress) && (
          <div className="space-y-4 border-t border-zinc-100 dark:border-zinc-800/80 pt-5">
            <div>
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Address Records</h3>
              <p className={TEXT_META}>Registered residential and communication addresses</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {profileData.currentAddress && (
                <div className="bg-zinc-50/80 dark:bg-zinc-950/60 p-4 sm:p-5 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 space-y-3">
                  <p className="text-xs font-semibold text-info uppercase tracking-wide">Current Address</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(profileData.currentAddress)
                      .filter(([, v]) => v)
                      .map(([k, val]) => (
                        <div key={k}>
                          <p className="text-sm text-zinc-400 capitalize mb-0.5">{k}</p>
                          <p className="font-bold text-zinc-800 dark:text-zinc-200 break-words">{String(val)}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
              {profileData.permanentAddress && (
                <div className="bg-zinc-50/80 dark:bg-zinc-950/60 p-4 sm:p-5 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 space-y-3">
                  <p className="text-xs font-semibold text-info uppercase tracking-wide">Permanent Address</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(profileData.permanentAddress)
                      .filter(([, v]) => v)
                      .map(([k, val]) => (
                        <div key={k}>
                          <p className="text-sm text-zinc-400 capitalize mb-0.5">{k}</p>
                          <p className="font-bold text-zinc-800 dark:text-zinc-200 break-words">{String(val)}</p>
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
      {/* HERO â€” who is signed in, and how many portals follow */}
      <div className={STAT_GRID}>
        <StatTile
          label="Signed in as"
          value={username || "â€”"}
          badge="VTOP"
          tone="neutral"
          sub="active portal session"
        />
        <StatTile
          label="Linked accounts"
          value={credAccounts.length}
          badge="Portals"
          tone="indigo"
          sub={
            credAccounts.length === 0
              ? "none synced yet"
              : `${credAccounts.length} portal${credAccounts.length === 1 ? "" : "s"} synced`
          }
        />
      </div>

      {/* Stored logins â€” editable, on this device */}
      <div className="space-y-3">
        <SectionHeader icon={Shield} title="Stored logins" count={3} />
        <p className="px-1 -mt-1 text-sm leading-relaxed text-zinc-400 dark:text-zinc-500 font-medium">
          Saved on this device alone for autofill and auto-login. Nothing here ever leaves your phone.
        </p>
        <div className={TILE_CARD}>
          <p className="text-sm font-bold text-text-heading font-outfit tracking-tight mb-3">VTOP portal</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">
                VTOP registration / username
              </span>
              <input
                type="text"
                value={changedUsername}
                onChange={(e) => setChangedUsername(e.target.value)}
                className={FIELD_INPUT}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">VTOP password</span>
              <span className="relative block">
                <input
                  type={showAppPassword ? "text" : "password"}
                  value={changedPassword}
                  onChange={(e) => setChangedPassword(e.target.value)}
                  className={`${FIELD_INPUT} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowAppPassword(!showAppPassword)}
                  title={showAppPassword ? "Hide password" : "Show password"}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 hit-expand text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 p-1 cursor-pointer ${FOCUS_RING} active:scale-95`}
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
                alert("Credentials saved locally!");
              }}
              disabled={!changedUsername || !changedPassword}
              className={`${PRIMARY_BUTTON} disabled:opacity-50 cursor-pointer`}
            >
              <Save className="w-3.5 h-3.5" />
              Save stored credentials
            </button>
          </div>
        </div>
        <div className={TILE_CARD}>
          <p className="text-sm font-bold text-text-heading font-outfit tracking-tight mb-3">LMS (Moodle)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">LMS username</span>
              <input
                type="text"
                value={lmsUsername}
                onChange={(e) => setLmsUsername(e.target.value)}
                placeholder="e.g. 22BCE1234"
                className={FIELD_INPUT}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted block">LMS password</span>
              <span className="relative block">
                <input
                  type={showLmsPassword ? "text" : "password"}
                  value={lmsPassword}
                  onChange={(e) => setLmsPassword(e.target.value)}
                  className={`${FIELD_INPUT} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowLmsPassword(!showLmsPassword)}
                  title={showLmsPassword ? "Hide password" : "Show password"}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 hit-expand text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 p-1 cursor-pointer ${FOCUS_RING} active:scale-95`}
                >
                  {showLmsPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </span>
            </label>
          </div>

          <div className="mt-4">
            <GhostButton onClick={saveLms} title="Save LMS credentials">
              <Save className="w-3.5 h-3.5" />
              {lmsSaved ? "Saved!" : "Save LMS credentials"}
            </GhostButton>
          </div>
          <p className="mt-3 text-sm text-text-secondary dark:text-text-muted font-medium">
            Used for course materials and deadline tracking. The app reloads once after saving so the new login takes
            effect.
          </p>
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
      </div>

      <p className="px-1 -mt-3 text-sm leading-relaxed text-zinc-400 dark:text-zinc-500 font-medium">
        These are the logins VTOP itself reports for your account â€” read live from your session, never stored.
      </p>

      {/* Linked portal accounts */}
      <div className="space-y-3">
        <SectionHeader
          icon={Key}
          title="Linked portal accounts"
          count={credAccounts.length}
          right={
            <GhostButton onClick={handleRefreshCreds} title="Sync portal keys">
              <RefreshCcw className={`w-3.5 h-3.5 ${refreshingCreds ? "animate-spin" : ""}`} />
              {refreshingCreds ? "Syncing" : "Sync"}
            </GhostButton>
          }
        />

        {credAccounts.length === 0 ? (
          <EmptyPanel
            icon={<Key className="w-7 h-7" />}
            tone="indigo"
            variant="dashed"
            title="No linked accounts yet"
            description="Pull your portal keys from VTOP and every login it reports for you will collect here."
            action={
              <button
                type="button"
                onClick={handleRefreshCreds}
                disabled={refreshingCreds}
                className={`${PRIMARY_BUTTON} disabled:opacity-50 cursor-pointer`}
              >
                <RefreshCcw className={`h-4 w-4 ${refreshingCreds ? "animate-spin" : ""}`} />
                Sync portal keys
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {credAccounts.map((row: any, idx: number) => {
              const accountName = row.account || "Portal Account";
              const userName = row.username || "";
              const pass = row.defaultCredentials || "";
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
                      value={userName || "â€”"}
                      valueClassName="font-mono text-xs truncate block"
                    />
                    {pass && (
                      <div className="flex items-stretch gap-2">
                        <div className="flex-1 min-w-0">
                          <KeyValue
                            label="Password"
                            value={showPasswords[idx] ? pass : "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"}
                            valueClassName="font-mono text-xs truncate block"
                          />
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <IconButton
                            title={showPasswords[idx] ? "Hide password" : "Show password"}
                            onClick={() => toggleShow(idx)}
                          >
                            {showPasswords[idx] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </IconButton>
                          <IconButton title="Copy password" onClick={() => copyToClipboard(pass)}>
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
                      className="block text-sm text-info hover:underline font-medium truncate"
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

      {/* Sign out */}
      <div className="space-y-3">
        <SectionHeader icon={LogOut} title="Sign out & end session" />
        <p className="px-1 -mt-1 text-sm leading-relaxed text-zinc-400 dark:text-zinc-500 font-medium">
          Two ways to sign out of this device. Both remove your saved logins.
        </p>
        <div className={TILE_CARD}>
          <div className="flex items-center gap-3">
            <span
              className={`h-10 w-10 shrink-0 rounded-2xl border flex items-center justify-center ${TONE_ICON_TILE.amber}`}
            >
              <KeyRound className="w-5 h-5" />
            </span>
            <div className={TEXT_BLOCK}>
              <p className="text-sm font-bold text-text-heading font-outfit tracking-tight">Forget my logins</p>
              <p className="text-sm text-text-secondary dark:text-text-muted font-medium mt-0.5">
                Removes your VTOP, Moodle, library and VITOL logins from this device. Your tasks, FFCS plans, friends
                and settings stay here for next time.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setForgetConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-black text-amber-700 dark:text-amber-300 transition-colors hover:bg-amber-500/20 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Forget logins and sign out
            </button>
          </div>
        </div>
        <div className={TILE_CARD}>
          <div className="flex items-center gap-3">
            <span
              className={`h-10 w-10 shrink-0 rounded-2xl border flex items-center justify-center ${TONE_ICON_TILE.red}`}
            >
              <LogOut className="w-5 h-5" />
            </span>
            <div className={TEXT_BLOCK}>
              <p className="text-sm font-bold text-text-heading font-outfit tracking-tight">
                Sign out and clear everything
              </p>
              <p className="text-sm text-text-secondary dark:text-text-muted font-medium mt-0.5">
                Removes your logins and everything AmazeCC has stored on this device, including tasks and FFCS plans.
                Only your theme is kept.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={handleLogOutRequest}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white transition-colors hover:bg-red-700 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out and clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // 2. Appearance & Theme Section
  const renderPreferencesContent = () => (
    <div className="space-y-6">
      {/* Theme & Layout Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-5">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Theme & Display Mode</h3>

        {/* Theme Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Theme Mode</p>
            <p className={TEXT_META}>Seamlessly switch between Light and Dark aesthetics</p>
          </div>
          <div className="flex rounded-xl bg-zinc-200/70 dark:bg-zinc-800 p-1 w-full sm:w-56 shrink-0">
            <button
              onClick={() => handleThemeChange("light")}
              className={`flex-1 min-h-11 py-1.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                theme === "light"
                  ? "bg-white dark:bg-zinc-700 text-info shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
              }`}
            >
              Light
            </button>
            <button
              onClick={() => handleThemeChange("dark")}
              className={`flex-1 min-h-11 py-1.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                theme === "dark"
                  ? "bg-zinc-900 text-info shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
              }`}
            >
              Dark
            </button>
          </div>
        </div>

        {/* Display size */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Display size</p>
            <p className={TEXT_META}>Scales text, spacing and controls together</p>
          </div>
          <SelectField
            value={settings?.uiSize === "compact" || settings?.uiSize === "large" ? settings.uiSize : "default"}
            onChange={(val) => updateSetting("uiSize", val)}
            options={[
              { value: "compact", label: "Compact" },
              { value: "default", label: "Default" },
              { value: "large", label: "Large" },
            ]}
            className="shrink-0"
          />
        </div>

        {/* Design system / UX variants moved to dedicated settings page */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-secondary/60 border border-border-muted">
          <div>
            <p className="text-sm font-bold text-text-primary">Design & UX</p>
            <p className={TEXT_META}>Design system and component UX variants now have a dedicated settings page.</p>
          </div>
          <button
            type="button"
            onClick={() => setScreen("design-ux" as SectionId)}
            className="inline-flex items-center gap-2 rounded-xl border border-border-muted bg-surface px-3 py-2 text-sm font-semibold text-text-primary hover:bg-surface-hover"
          >
            Open Design & UX
          </button>
        </div>

        {/* Timetable Pill Style */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Timetable Class Density</p>
            <p className={TEXT_META}>Choose between compact 2-line cards or spacious multi-line cards</p>
          </div>
          <SelectField
            value={(settings?.timetablePillStyle as string) || "compact"}
            onChange={(val) => updateSetting("timetablePillStyle", val)}
            options={[
              { value: "compact", label: "ðŸ“‹ Compact (2-Line Info + Percentage on Right)" },
              { value: "detailed", label: "ðŸƒ Detailed (Spacious Multi-line Card)" },
            ]}
            className="shrink-0"
          />
        </div>

        {/* Timetable Grid Layout */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Timetable Grid Layout</p>
            <p className={TEXT_META}>
              Auto uses the vertical day-by-time heatmap on phones and the full grid on larger screens
            </p>
          </div>
          <SelectField
            value={(settings?.timetableViewMode as string) || "auto"}
            onChange={(val) => updateSetting("timetableViewMode", val)}
            options={[
              { value: "auto", label: "âœ¨ Auto (Recommended)" },
              { value: "vertical", label: "ðŸ“± Vertical Heatmap (Days Ã— Times)" },
              { value: "horizontal", label: "ðŸ“Š Full Grid (Days Ã— Periods)" },
            ]}
            className="shrink-0"
          />
        </div>

        {/* Vertical Grid Cell Density */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Vertical Grid Cell Density</p>
            <p className={TEXT_META}>
              Compact shows the slot only and fits the whole week on screen without swiping â€” phones default to it
              until you pick
            </p>
          </div>
          <SelectField
            value={effectiveCellDensity(settings?.timetableCellDensity, settings?.timetableDensityTouched, isMobile)}
            onChange={(val) => setTimetableDensity(val as "full" | "compact")}
            options={[
              { value: "full", label: "ðŸ“‹ Full (Slot + Course Code)" },
              { value: "compact", label: "ðŸ”¹ Compact (Slot Only, Fits Screen)" },
            ]}
            className="shrink-0"
          />
        </div>

        {/* Tasks Placement on Home */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Home Tasks Placement</p>
            <p className={TEXT_META}>
              Display task badges inline with timetable classes or in a dedicated section below
            </p>
          </div>
          <SelectField
            value={settings?.tasksInlineOnHome !== false ? "inline" : "separate"}
            onChange={(val) => updateSetting("tasksInlineOnHome", val === "inline")}
            options={[
              { value: "inline", label: "âœ¨ Unified (Inline 3rd line on classes)" },
              { value: "separate", label: "ðŸ“‘ Clean classes (Section below timetable)" },
            ]}
            className="shrink-0"
          />
        </div>
      </div>

      {/* Privacy & Visibility Toggles Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Audio & Feedback</h3>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Sound & Action Audio</p>
              <p className={TEXT_META}>Play subtle audio feedback when completing tasks or toggling states</p>
            </div>
            <Switch
              checked={settings?.soundEnabled ?? true}
              onCheckedChange={(val) => updateSetting("soundEnabled", val)}
            />
          </div>
        </div>
      </div>

      {/* Color Palette Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Color Palette & Accent</h3>
        <p className={TEXT_META}>Personalize the interface accent colors and gradient accents</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          {COLOR_PALETTES.map((palette) => (
            <button
              key={palette.id}
              type="button"
              onClick={() => updateSetting("colorPalette", palette.id)}
              className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                activePalette === palette.id
                  ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20"
                  : "border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
              }`}
            >
              <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">{palette.label}</span>
              <span className="flex -space-x-1">
                {palette.swatches.map((color) => (
                  <span
                    key={color}
                    className="h-4 w-4 rounded-full border border-white/70 dark:border-zinc-900 shadow-xs"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>

        {activePalette === "custom" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/60 dark:bg-zinc-950/40 mt-3">
            {[
              ["accent", "Accent Color"],
              ["background", "Background"],
              ["surface", "Surface Card"],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-2 text-sm font-bold text-zinc-700 dark:text-zinc-300"
              >
                <span>{label}</span>
                <input
                  type="color"
                  value={customPalette[key as "accent" | "background" | "surface"]}
                  onChange={(e) => updateCustomPalette(key as "accent" | "background" | "surface", e.target.value)}
                  className="h-8 w-12 cursor-pointer rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent p-0.5"
                />
              </label>
            ))}
          </div>
        )}

        {/* The card interior toggle: the grade-insights gray everywhere, or the
            classic translucent zinc glass. Applies app-wide through the
            `.card-surface` rule the surface tokens ride. */}
        <div className="flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800/60 pt-4 mt-1">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Classic Zinc Glass Cards</p>
            <p className={TEXT_META}>
              Off â€” the solid gray card interior the grade insights card uses. On â€” the older translucent zinc cards
              with a backdrop blur.
            </p>
          </div>
          <Switch
            checked={settings?.cardSurfaceZinc ?? false}
            onCheckedChange={(val) => updateSetting("cardSurfaceZinc", val)}
          />
        </div>
      </div>
    </div>
  );

  // 2b. Home & privacy Section
  const renderHomePrivacyContent = () => {
    const selectedPrivacyCategories = privacyCategories(settings);
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Home</h3>
            <p className={TEXT_META}>What the Home screen shows.</p>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Swipe up to open Modules</p>
                <p className={TEXT_META}>Swipe up on the phone navigation bar to open Modules.</p>
              </div>
              <Switch
                checked={settings?.swipeUpModules !== false}
                onCheckedChange={(val) => updateSetting("swipeUpModules", val)}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Tasks on Home</p>
                <p className={TEXT_META}>
                  Display task badges inline with timetable classes or in a dedicated section below
                </p>
              </div>
              <SelectField
                value={settings?.tasksInlineOnHome !== false ? "inline" : "separate"}
                onChange={(val) => updateSetting("tasksInlineOnHome", val === "inline")}
                options={[
                  { value: "inline", label: "Inline (3rd line on each class)" },
                  { value: "separate", label: "Clean classes (section below)" },
                ]}
                className="shrink-0"
              />
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Show GPA on Home</p>
                <p className={TEXT_META}>Display cumulative CGPA score cards on the home page and sidebar</p>
              </div>
              <Switch checked={settings?.showGpa ?? false} onCheckedChange={(val) => updateSetting("showGpa", val)} />
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Show my VTOP photo</p>
                <p className={TEXT_META}>
                  Off: the AmazeCC logo shows instead. On: your VTOP photo shows on Home, the sidebar and your profile
                </p>
              </div>
              <Switch
                checked={settings?.showProfilePhoto ?? false}
                onCheckedChange={(val) => {
                  updateSetting("profilePhotoChosen", true);
                  updateSetting("showProfilePhoto", val);
                }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Privacy</h3>
            <p className={TEXT_META}>
              Cover your CGPA and GPA on Home and in the sidebar when someone can see your screen. Every other page
              shows them. Hover or tap a covered value to peek.
            </p>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Privacy mode</p>
                <p className={TEXT_META}>Hides CGPA and GPA. Shortcut: Alt/Option + P</p>
              </div>
              <Switch
                checked={selectedPrivacyCategories.length > 0}
                onCheckedChange={(val) => setSettings((prev: any) => setPrivacyMode(prev, val))}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Cover style</p>
                <p className={TEXT_META}>Comic is text; Marker is an opaque scribble.</p>
              </div>
              <SelectField
                value={settings?.privacyCoverStyle ?? "comic"}
                onChange={(style) => updateSetting("privacyCoverStyle", style as "comic" | "marker")}
                options={[
                  { value: "comic", label: "Comic  #@%!" },
                  { value: "marker", label: "Marker" },
                ]}
                className="w-36 shrink-0"
              />
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Remove the CGPA card from Home</p>
                <p className={TEXT_META}>With privacy mode on, Home leaves the card out instead of covering it</p>
              </div>
              <Switch
                checked={settings?.privacyRemoveCgpaCard !== false}
                onCheckedChange={(val) => updateSetting("privacyRemoveCgpaCard", val)}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // 3. Academic & Schedule Section
  const renderAcademicContent = () => (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-5">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Semester & Terms</h3>

        {/* Active Semester Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Active Semester</p>
            <p className={TEXT_META}>Select term to fetch attendance, marks, and timetable</p>
          </div>
          <div className="flex gap-2 w-full sm:w-80 shrink-0">
            <SelectField
              value={selectedSemester}
              onChange={(val) => setSelectedSemester(val)}
              options={(config.semesterIDs ?? []).map((id: string) => ({
                value: id,
                label: formatSemesterName(id),
              }))}
              searchable
              className="flex-1 sm:w-auto"
            />
            <Button
              onClick={handleSaveSemester}
              disabled={!selectedSemester || selectedSemester === currSemesterID}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm px-3.5 py-2 rounded-xl"
            >
              <Save size={14} className="mr-1.5" /> Save
            </Button>
          </div>
        </div>

        {/* Academic Calendar Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Academic Calendar</p>
            <p className={TEXT_META}>Default calendar scheme for exam dates and working days</p>
          </div>
          <SelectField
            value={calendarType || "ALL"}
            onChange={(val) => setCalendarType(val)}
            options={[
              { value: "ALL", label: "General Semester" },
              { value: "ALL02", label: "General Flexible" },
              { value: "ALL03", label: "General Freshers" },
              { value: "ALL05", label: "General LAW" },
              { value: "ALL06", label: "Flexible Freshers" },
              { value: "ALL08", label: "Cohort LAW" },
              { value: "ALL11", label: "Flexible Research" },
              { value: "WEI", label: "Weekend Intra Semester" },
            ]}
            className="sm:w-80 shrink-0"
          />
        </div>

        {/* Target Attendance Threshold */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Target Attendance Goal</p>
            <p className={TEXT_META}>Target threshold for safe bunk margin calculations</p>
          </div>
          <SelectField
            value={String(settings?.targetAttendance ?? 75)}
            onChange={(val) => updateSetting("targetAttendance", parseInt(val, 10))}
            options={[
              { value: "75", label: "75% (Standard Exam Eligibility)" },
              { value: "80", label: "80% (Safety Buffer)" },
              { value: "85", label: "85% (Bus Registration / Dayscholar Goal)" },
              { value: "90", label: "90% (Distinction Honor Target)" },
            ]}
            className="sm:w-80 shrink-0"
          />
        </div>

        {/* Precision Decimal Toggle */}
        <div className="flex items-center justify-between py-1">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Use One Decimal Place</p>
            <p className={TEXT_META}>Round attendance stats and scores to 1 decimal place instead of 2</p>
          </div>
          <Switch checked={decimalValues} onCheckedChange={setDecimalValues} />
        </div>
      </div>

      {/* Pomodoro Focus & Study Defaults */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">
            Pomodoro Focus &amp; Study Settings
          </h3>
          <p className={TEXT_META}>Customize default work interval, break lengths, and rounds for study sessions</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
            <label htmlFor="pomodoro-focus" className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
              Focus Duration (min)
            </label>
            <input
              id="pomodoro-focus"
              type="number"
              min="5"
              max="120"
              value={settings?.taskPomodoroFocus || 25}
              onChange={(e) => updateSetting("taskPomodoroFocus", Math.max(5, Number(e.target.value)))}
              className="w-full text-xs font-bold rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2 text-zinc-900 dark:text-white"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
            <label htmlFor="pomodoro-break" className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
              Break Duration (min)
            </label>
            <input
              id="pomodoro-break"
              type="number"
              min="1"
              max="60"
              value={settings?.taskPomodoroBreak || 5}
              onChange={(e) => updateSetting("taskPomodoroBreak", Math.max(1, Number(e.target.value)))}
              className="w-full text-xs font-bold rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2 text-zinc-900 dark:text-white"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
            <label htmlFor="pomodoro-rounds" className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
              Default Rounds
            </label>
            <input
              id="pomodoro-rounds"
              type="number"
              min="1"
              max="16"
              value={settings?.taskPomodoroRounds || 4}
              onChange={(e) => updateSetting("taskPomodoroRounds", Math.max(1, Number(e.target.value)))}
              className="w-full text-xs font-bold rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2 text-zinc-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Residential & Hostel Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Residential Status & Mess</h3>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Hostel vs Day Scholar</p>
            <p className={TEXT_META}>Affects mess menu shortcuts and gate pass integrations</p>
          </div>
          <div className="flex rounded-xl bg-zinc-200/70 dark:bg-zinc-800 p-1 w-full sm:w-56 shrink-0">
            <button
              onClick={() => {
                setResidentialStatus("hosteller");
                setIsDayscholarWithBus(false);
              }}
              className={`flex-1 min-h-11 py-1.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                residentialStatus === "hosteller"
                  ? "bg-white dark:bg-zinc-700 text-info shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
              }`}
            >
              Hosteller
            </button>
            <button
              onClick={() => setResidentialStatus("dayscholar")}
              className={`flex-1 min-h-11 py-1.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                residentialStatus === "dayscholar"
                  ? "bg-white dark:bg-zinc-700 text-info shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
              }`}
            >
              Dayscholar
            </button>
          </div>
        </div>

        {residentialStatus === "dayscholar" && (
          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={isDayscholarWithBus}
              onChange={(e) => setIsDayscholarWithBus(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
              Registered for University Transport / Bus
            </span>
          </label>
        )}

        <div className="flex items-center justify-between py-1">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Smart Mess Menu Auto-Filter</p>
            <p className={TEXT_META}>Auto-select meal schedule based on current week of the month</p>
          </div>
          <Switch
            checked={settings?.smartMessFilter ?? false}
            onCheckedChange={(val) => updateSetting("smartMessFilter", val)}
          />
        </div>
      </div>
    </div>
  );

  // 4b. Sync Modes page: default picker plus the full editor inline.
  const renderSyncModesPage = () => (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5">
        <SyncCadenceGuide />
      </div>

      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-5">
        <div>
          <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Default Sync Mode</h3>
          <p className={`${TEXT_META} mt-0.5`}>
            Used by the reload button, the sync sheet and the command palette. The starred mode below is the current
            default â€” picking here, starring a row, or tapping a mode in the sync sheet all change it.
          </p>
        </div>
        <SelectField
          value={settings?.defaultSyncMode || "quarterly"}
          onChange={(val) => updateSetting("defaultSyncMode", val)}
          options={listModes(customSyncModes).map((m) => ({
            value: m.id,
            label: m.builtIn ? m.label : `${m.label} (custom)`,
          }))}
        />
      </div>

      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5">
        <SyncModeEditorContent
          onChanged={setCustomSyncModes}
          defaultId={settings?.defaultSyncMode || "quarterly"}
          onSetDefault={(id) => updateSetting("defaultSyncMode", id)}
          onRun={onRunSyncMode}
        />
      </div>
    </div>
  );
  // 4. Data Sync Section
  const renderSyncContent = () => (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">
              Data Synchronization Policies
            </h3>
            <p className={`${TEXT_META} mt-0.5`}>
              Choose which modules refresh automatically to conserve data and API limits
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => handleToggleAllSync(true)}
              className="px-3 py-1.5 text-sm font-bold rounded-xl bg-info/10 text-info border border-info/20 hover:bg-info/15 transition-all cursor-pointer"
            >
              Enable All
            </button>
            <button
              onClick={() => handleToggleAllSync(false)}
              className="px-3 py-1.5 text-sm font-bold rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 transition-all cursor-pointer"
            >
              Disable All
            </button>
          </div>
        </div>

        {/* Background Sync Frequency */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Background Auto-Refresh</p>
            <p className={TEXT_META}>
              When off, syncing only happens when you tap Sync â€” nothing hits the server otherwise. When a cadence is
              set, the sweep runs on that timer and pulls only what has come due (attendance at most once a day).
            </p>
          </div>
          <SelectField
            value={(settings?.autoSyncInterval as string) || "off"}
            onChange={(val) => updateSetting("autoSyncInterval", val)}
            options={[
              { value: "off", label: "Off (Sync Only When You Press It)" },
              { value: "15m", label: "Every 15 Minutes (Gated)" },
              { value: "30m", label: "Every 30 Minutes (Gated)" },
              { value: "1h", label: "Every 1 Hour (Gated)" },
            ]}
            className="shrink-0"
          />
        </div>

        {/* Default Sync Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/60 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Default Sync Mode</p>
            <p className={TEXT_META}>
              Daily for attendance-only, Weekly for /ffcs, Monthly for the full monthly set, Quarterly for everything,
              or one of your custom modes. Manual sync always refreshes the daily tier; deeper tiers fire only when due.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SelectField
              value={settings?.defaultSyncMode || "quarterly"}
              onChange={(val) => updateSetting("defaultSyncMode", val)}
              options={listModes(customSyncModes).map((m) => ({
                value: m.id,
                label: m.builtIn ? m.label : `${m.label} (custom)`,
              }))}
              className="shrink-0"
            />
            <button
              onClick={() => {
                setCustomSyncModes(loadCustomModes());
                setModeEditorOpen(true);
              }}
              className="px-3 py-1.5 text-sm font-bold rounded-xl bg-info/10 text-info border border-info/20 hover:bg-info/15 transition-all cursor-pointer whitespace-nowrap"
            >
              Manage
            </button>
          </div>
        </div>
        {modeEditorOpen && (
          <SyncModeEditor
            open={modeEditorOpen}
            onClose={() => setModeEditorOpen(false)}
            onChanged={setCustomSyncModes}
            defaultId={settings?.defaultSyncMode || "quarterly"}
            onSetDefault={(id) => updateSetting("defaultSyncMode", id)}
            onRun={onRunSyncMode}
          />
        )}

        {/* Sync Toggles List */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Sync Profile & Hosteller Data</p>
              <p className={TEXT_META}>Credentials, contact numbers, and hostel room information</p>
            </div>
            <Switch
              checked={settings?.syncProfileData ?? true}
              onCheckedChange={(val) => updateSetting("syncProfileData", val)}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Sync Additional Bulk Data</p>
              <p className={TEXT_META}>
                Master switch for background records: EXC, minor/honour and course completions
              </p>
            </div>
            <Switch
              checked={settings?.syncAdditionalData ?? true}
              onCheckedChange={(val) => updateSetting("syncAdditionalData", val)}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                Sync Extra-Curricular (EXC) Registration
              </p>
              <p className={TEXT_META}>Clubs, chapters, and co-curricular credit allocations</p>
            </div>
            <Switch
              checked={settings?.syncExcRegistration ?? true}
              onCheckedChange={(val) => updateSetting("syncExcRegistration", val)}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Sync Minor & Honour Registrations</p>
              <p className={TEXT_META}>Minor degrees and honour program course completions</p>
            </div>
            <Switch
              checked={settings?.syncMinorHonour ?? true}
              onCheckedChange={(val) => updateSetting("syncMinorHonour", val)}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Sync Course Completion Records</p>
              <p className={TEXT_META}>Completed coursework and credit eligibility records</p>
            </div>
            <Switch
              checked={settings?.syncCourseCompletion ?? true}
              onCheckedChange={(val) => updateSetting("syncCourseCompletion", val)}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Reload All Data on Global Refresh</p>
              <p className={TEXT_META}>Refresh button triggers a full multi-module sweep instead of attendance only</p>
            </div>
            <Switch checked={reloadAllData} onCheckedChange={setReloadAllData} />
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Low Data Saver Mode</p>
              <p className={TEXT_META}>Disables automatic prefetching of heavy assets on metered connections</p>
            </div>
            <Switch
              checked={settings?.lowDataMode ?? false}
              onCheckedChange={(val) => updateSetting("lowDataMode", val)}
            />
          </div>
        </div>

        <GhostButton onClick={() => screens.go("sync-modes")} className="w-full justify-center py-2.5">
          <Sliders size={14} className="text-indigo-500" />
          <span>Sync Modes &amp; Custom Sweeps</span>
        </GhostButton>
      </div>

      <SyncLogCard />
    </div>
  );

  // 5. Navigation & Mobile Section
  const renderNavigationContent = () => (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-5">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">
          Mobile Bottom Navigation Bar
        </h3>
        <p className={TEXT_META}>
          Pin up to 4 custom shortcuts to your bottom navigation bar for quick access. Home is always present.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {[
            "attendance",
            "academics",
            "tools",
            "payments",
            "libraries",
            "cabshare",
            "transport",
            "more",
            "profile",
            "credentials",
          ].map((tabId) => {
            const pinned = settings?.pinnedNavTabs ?? [];
            const isPinned = pinned.includes(tabId);
            const atLimit = !isPinned && pinned.length >= 4;
            const label = getPinLabel(tabId);

            return (
              <button
                key={tabId}
                onClick={() => {
                  if (atLimit) {
                    setPinNotice("4 of 4 pins used â€” unpin one first");
                    return;
                  }
                  const current = settings?.pinnedNavTabs ?? [];
                  const next = isPinned ? current.filter((id: string) => id !== tabId) : [...current, tabId];
                  setPinNotice(null);
                  updateSetting("pinnedNavTabs", next);
                }}
                className={`hit-expand flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                  isPinned
                    ? "bg-primary border-primary text-primary-foreground shadow-xs"
                    : atLimit
                      ? "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-600"
                      : "bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-info"
                }`}
                title={atLimit ? "4 of 4 pins used â€” unpin one first" : undefined}
              >
                {isPinned && <Check className="w-3.5 h-3.5" />}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        {pinNotice && (
          <p role="status" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
            {pinNotice}
          </p>
        )}
      </div>

      {/* Push Notifications Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Push Notifications</h3>
        <p className={TEXT_META}>Receive exam reminders, attendance alerts, and moodle deadline notifications</p>
        <div className="pt-2">
          <PushNotificationManager />
        </div>
      </div>

      {/* Install â€” only rendered when the browser offers the prompt. */}
      <PwaInstallCard />
    </div>
  );

  // 6. Advanced & System Section
  const renderAdvancedContent = () => (
    <div className="space-y-6">
      <LocalDataBackupCard />

      {/* App Icon Card */}
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white font-outfit">Application Icon</h3>
        <p className={TEXT_META}>Choose which icon is displayed across header brandings</p>

        <div className="flex gap-4 pt-1">
          <button
            onClick={() => handleIconChange("default")}
            className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer ${
              appIcon === "default"
                ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20"
                : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
            }`}
          >
            <img
              loading="lazy"
              decoding="async"
              src={getAssetPath("/logo.png")}
              alt="Default Icon"
              className="w-12 h-12 rounded-xl shadow-xs object-cover"
            />
            <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">Default</span>
          </button>
          <button
            onClick={() => handleIconChange("fire")}
            className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer ${
              appIcon === "fire"
                ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20"
                : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
            }`}
          >
            <img
              loading="lazy"
              decoding="async"
              src={getAssetPath("/images/icons/fire.png")}
              alt="Fire Icon"
              className="w-12 h-12 rounded-xl shadow-xs object-cover"
            />
            <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">Fire</span>
          </button>
        </div>
      </div>
      <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-100 dark:divide-zinc-800/60 overflow-hidden">
        {/* Local Storage â€” a drill-down, so it pushes a screen on the settings
            stack and inherits this page's header and back button, rather than
            opening an overlay with a second copy of both. */}
        <button
          type="button"
          onClick={() => screens.go("storage")}
          className="w-full flex items-center justify-between p-4 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
              <Database size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-zinc-900 dark:text-white block">Local Storage Viewer</span>
              <span className={`${TEXT_META} block truncate mt-0.5`}>
                Inspect raw client cache entries, tokens, and database keys
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </button>

        {/* API Endpoint */}
        <div className="p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-950/30">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`p-2.5 rounded-xl border shrink-0 ${TONE_ICON_TILE.violet}`}>
              <Link2 size={18} />
            </div>
            <div className={TEXT_BLOCK}>
              <span className="font-bold text-sm text-zinc-900 dark:text-white block">API Priority Order</span>
              <span className={`${TEXT_META} block mt-0.5`}>
                Choose which server is tried first. Failover moves down the list only on timeout/network/5xx.
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {listMounts().map((m, idx) => {
              const order = getMountOrder();
              return (
                <div
                  key={m.id}
                  className="flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                      {idx + 1}. {m.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono truncate">{m.baseUrl}</div>
                  </div>
                  <button
                    type="button"
                    className="px-2 py-1 text-xs font-bold rounded-lg border border-zinc-200 dark:border-zinc-700"
                    onClick={() => {
                      preferMount(m.id);
                      setMountOrderState(getMountOrder());
                      if (m.id === "legacy") applyApiChoice("default");
                      else if (m.id === "hono") applyApiChoice("backup");
                    }}
                  >
                    Use first
                  </button>
                  <button
                    type="button"
                    className="px-2 py-1 text-xs font-bold rounded-lg border border-zinc-200 dark:border-zinc-700"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...order];
                      if (idx <= 0) return;
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      setMountOrder(next);
                      setMountOrderState(getMountOrder());
                    }}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className="px-2 py-1 text-xs font-bold rounded-lg border border-zinc-200 dark:border-zinc-700"
                    disabled={idx === order.length - 1}
                    onClick={() => {
                      const next = [...order];
                      if (idx >= next.length - 1) return;
                      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                      setMountOrder(next);
                      setMountOrderState(getMountOrder());
                    }}
                  >
                    Down
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className="px-3 py-2 text-xs font-bold rounded-xl border border-zinc-200 dark:border-zinc-700"
              onClick={() => {
                resetMountOrder();
                setMountOrderState(getMountOrder());
                applyApiChoice("default");
              }}
            >
              Reset order
            </button>
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-zinc-700 dark:text-zinc-300">
              Advanced: custom legacy host
            </summary>
            <div className="mt-2 space-y-2">
              <SegmentedControl
                value={apiChoice}
                onChange={(choice) => {
                  if (choice === "custom") {
                    setApiChoice("custom");
                    return;
                  }
                  applyApiChoice(choice);
                }}
                options={[
                  { value: "default", label: "Default" },
                  ...(hasBackupApi() ? [{ value: "backup" as ApiHostChoice, label: "Mirror" }] : []),
                  { value: "custom", label: "Custom" },
                ]}
              />
              {apiChoice === "custom" && (
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://api.amazecc.com"
                    value={customApiInput}
                    onChange={(e) => setCustomApiInput(e.target.value)}
                    className={`${FIELD_INPUT} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={saveCustomApiUrl}
                    disabled={!customApiInput.trim()}
                    className="px-4 py-2 text-sm font-bold text-primary-foreground bg-primary hover:bg-primary/90 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              )}
              <p className="text-sm leading-relaxed text-text-secondary dark:text-text-muted font-medium">
                Legacy active host: <span className="font-mono">{getActiveApiUrl()}</span> (used by old fallback paths
                only).
              </p>
            </div>
          </details>
        </div>

        {/* Backup Settings */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleExportSettings}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleExportSettings();
            }
          }}
          className={`flex items-center justify-between p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer ${FOCUS_RING_INSET}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Save size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-zinc-900 dark:text-white block">Backup / Export Settings</span>
              <span className={`${TEXT_META} block truncate mt-0.5`}>
                Save application preferences, layout options, and custom name to file
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </div>

        {/* Restore Settings */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleImportSettings}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleImportSettings();
            }
          }}
          className={`flex items-center justify-between p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer ${FOCUS_RING_INSET}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
              <ExternalLink size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-zinc-900 dark:text-white block">Restore / Import Settings</span>
              <span className={`${TEXT_META} block truncate mt-0.5`}>
                Import and restore configuration from a settings backup JSON file
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </div>

        {/* Keyboard Shortcuts */}
        <div
          role="button"
          tabIndex={0}
          onClick={onOpenShortcutsHelp}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenShortcutsHelp();
            }
          }}
          className={`flex items-center justify-between p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer ${FOCUS_RING_INSET}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
              <Keyboard size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-zinc-900 dark:text-white block">
                Keyboard Shortcuts Cheat-Sheet
              </span>
              <span className={`${TEXT_META} block truncate mt-0.5`}>
                View interactive hotkey shortcuts for quick navigation
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </div>

        {/* Reset Cache */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleResetCache}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleResetCache();
            }
          }}
          className={`flex items-center justify-between p-4 hover:bg-red-500/5 transition-colors cursor-pointer ${FOCUS_RING_INSET}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-600 shrink-0">
              <RefreshCcw size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-red-600 block">Reset Application Cache</span>
              <span className="text-sm text-red-500/80 block truncate mt-0.5">
                Clear all stored data, cached timetables, and reload fresh
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-red-400 shrink-0" />
        </div>

        {/* Log Out */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleLogOutRequest}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleLogOutRequest();
            }
          }}
          className={`flex items-center justify-between p-4 hover:bg-red-500/5 transition-colors cursor-pointer ${FOCUS_RING_INSET}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-4">
            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-600 shrink-0">
              <LogOut size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-red-600 block">Sign Out</span>
              <span className="text-sm text-red-500/80 block truncate mt-0.5">
                Removes your logins and all data stored on this device
              </span>
            </div>
          </div>
          <ChevronRight size={16} className="text-red-400 shrink-0" />
        </div>
      </div>
    </div>
  );

  // 7. About & Community Section
  //
  // Was a hand-copy of the About tab: the same wordmark block, the same
  // quickLinks, the same changelog / hall-of-fame / GitHub / privacy / terms
  // rows, with its own version numbers that had already drifted out of date
  // (v3.2.0 / 2026.0816). It now renders `AboutBody` â€” the same body the About
  // tab shows â€” so the two cannot disagree, and the version comes from
  // `package.json` and the generated `buildInfo.json` once, in one place.
  // 2b. Design & UX Section (separate page for DS + component UX variants)
  const renderDesignUxContent = () => {
    const resolved = resolvedSettingsScreen;
    const enabled = resolved?.enabledFeatures.includes("design-system") ?? true;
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
              value={(() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.designSystem || "__global__";
                } catch {
                  return "__global__";
                }
              })()}
              onChange={(val) => {
                try {
                  const raw = localStorage.getItem("uiEngine.config.v1");
                  const cfg = raw
                    ? JSON.parse(raw)
                    : {
                        version: 1,
                        global: { designSystem: designSystemId },
                        screens: {},
                        components: {},
                        designSystems: {},
                      };
                  cfg.screens = cfg.screens || {};
                  cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                  if (val === "__global__") delete cfg.screens[featureScreenId].designSystem;
                  else cfg.screens[featureScreenId].designSystem = val;
                  localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                  window.dispatchEvent(new Event("ui-engine:config"));
                } catch {}
              }}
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
              value={(() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.ux?.sidebar || "__global__";
                } catch {
                  return "__global__";
                }
              })()}
              onChange={(val) => {
                try {
                  const raw = localStorage.getItem("uiEngine.config.v1");
                  const cfg = raw
                    ? JSON.parse(raw)
                    : {
                        version: 1,
                        global: { designSystem: designSystemId },
                        screens: {},
                        components: {},
                        designSystems: {},
                      };
                  cfg.screens = cfg.screens || {};
                  cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                  cfg.screens[featureScreenId].ux = cfg.screens[featureScreenId].ux || {};
                  if (val === "__global__") delete cfg.screens[featureScreenId].ux.sidebar;
                  else cfg.screens[featureScreenId].ux.sidebar = val;
                  localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                  window.dispatchEvent(new Event("ui-engine:config"));
                } catch {}
              }}
              options={[
                { value: "__global__", label: "Use global" },
                { value: "sidebar.rounded", label: "Rounded sidebar" },
                { value: "sidebar.modern", label: "Modern sidebar" },
              ]}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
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
              value={(() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.ux?.["mobile-nav"] || "__global__";
                } catch {
                  return "__global__";
                }
              })()}
              onChange={(val) => {
                try {
                  const raw = localStorage.getItem("uiEngine.config.v1");
                  const cfg = raw
                    ? JSON.parse(raw)
                    : {
                        version: 1,
                        global: { designSystem: designSystemId },
                        screens: {},
                        components: {},
                        designSystems: {},
                      };
                  cfg.screens = cfg.screens || {};
                  cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                  cfg.screens[featureScreenId].ux = cfg.screens[featureScreenId].ux || {};
                  if (val === "__global__") delete cfg.screens[featureScreenId].ux["mobile-nav"];
                  else cfg.screens[featureScreenId].ux["mobile-nav"] = val;
                  localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                  window.dispatchEvent(new Event("ui-engine:config"));
                } catch {}
              }}
              options={[
                { value: "__global__", label: "Use global" },
                { value: "mobile-nav.rounded", label: "Rounded mobile nav" },
                { value: "mobile-nav.modern", label: "Modern mobile nav" },
              ]}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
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
              value={(() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.ux?.["dialog"] || "__global__";
                } catch {
                  return "__global__";
                }
              })()}
              onChange={(val) => {
                try {
                  const raw = localStorage.getItem("uiEngine.config.v1");
                  const cfg = raw
                    ? JSON.parse(raw)
                    : {
                        version: 1,
                        global: { designSystem: designSystemId },
                        screens: {},
                        components: {},
                        designSystems: {},
                      };
                  cfg.screens = cfg.screens || {};
                  cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                  cfg.screens[featureScreenId].ux = cfg.screens[featureScreenId].ux || {};
                  if (val === "__global__") delete cfg.screens[featureScreenId].ux["dialog"];
                  else cfg.screens[featureScreenId].ux["dialog"] = val;
                  localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                  window.dispatchEvent(new Event("ui-engine:config"));
                } catch {}
              }}
              options={[
                { value: "__global__", label: "Use global" },
                { value: "dialog.default", label: "dialog.default" },
                { value: "dialog.compact", label: "dialog.compact" },
              ]}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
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
              value={(() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.ux?.["feedback"] || "__global__";
                } catch {
                  return "__global__";
                }
              })()}
              onChange={(val) => {
                try {
                  const raw = localStorage.getItem("uiEngine.config.v1");
                  const cfg = raw
                    ? JSON.parse(raw)
                    : {
                        version: 1,
                        global: { designSystem: designSystemId },
                        screens: {},
                        components: {},
                        designSystems: {},
                      };
                  cfg.screens = cfg.screens || {};
                  cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                  cfg.screens[featureScreenId].ux = cfg.screens[featureScreenId].ux || {};
                  if (val === "__global__") delete cfg.screens[featureScreenId].ux["feedback"];
                  else cfg.screens[featureScreenId].ux["feedback"] = val;
                  localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                  window.dispatchEvent(new Event("ui-engine:config"));
                } catch {}
              }}
              options={[
                { value: "__global__", label: "Use global" },
                { value: "feedback.default", label: "feedback.default" },
                { value: "feedback.compact", label: "feedback.compact" },
              ]}
              className="shrink-0 min-w-[220px]"
            />
          </div>
          <p className="text-[11px] text-text-muted">
            Applies to selected screen: <span className="font-semibold">{featureScreenId}</span>.
          </p>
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
              const val = (() => {
                try {
                  const cfg = JSON.parse(localStorage.getItem("uiEngine.config.v1") || "{}");
                  return cfg?.screens?.[featureScreenId]?.variants?.[contract] || "__default__";
                } catch {
                  return "__default__";
                }
              })();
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
                    onChange={(next) => {
                      try {
                        const raw = localStorage.getItem("uiEngine.config.v1");
                        const cfg = raw
                          ? JSON.parse(raw)
                          : {
                              version: 1,
                              global: { designSystem: designSystemId },
                              screens: {},
                              components: {},
                              designSystems: {},
                            };
                        cfg.screens = cfg.screens || {};
                        cfg.screens[featureScreenId] = cfg.screens[featureScreenId] || {};
                        cfg.screens[featureScreenId].variants = cfg.screens[featureScreenId].variants || {};
                        if (next === "__default__") delete cfg.screens[featureScreenId].variants[contract];
                        else cfg.screens[featureScreenId].variants[contract] = next;
                        localStorage.setItem("uiEngine.config.v1", JSON.stringify(cfg));
                        window.dispatchEvent(new Event("ui-engine:config"));
                      } catch {}
                    }}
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

  const getSectionContent = (id: SectionId) => {
    switch (id) {
      case "profile":
        return renderProfileContent();
      case "credentials":
        return renderCredentialsContent();
      case "preferences":
        return renderPreferencesContent();
      case "design-ux":
        return renderDesignUxContent();
      case "home-privacy":
        return renderHomePrivacyContent();
      case "academic":
        return renderAcademicContent();
      case "sync":
        return renderSyncContent();
      case "sync-modes":
        return renderSyncModesPage();
      case "navigation":
        return renderNavigationContent();
      case "advanced":
        return renderAdvancedContent();
      case "about":
        return renderAboutContent();
      default:
        return null;
    }
  };

  /* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     MAIN RENDER
  â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  return (
    /*
     * This wrapper exists only to host the overlay modals below, and to clear
     * the mobile bottom nav. It deliberately carries no horizontal padding and
     * no max-width.
     *
     * It used to be `px-3 sm:px-6 md:px-8 max-w-6xl mx-auto`, wrapped around a
     * `PageShell` that is *already* `max-w-4xl mx-auto` â€” so the settings
     * content was inset twice: once by the wrapper's own padding, and again by
     * centring a narrower column inside a wider capped one. Every other page
     * in the app (Event Hub, Club Hub, Free Classrooms) is mounted with no
     * padding and no width cap, and lets `PageShell` own the column, so this
     * now does too.
     *
     * `pb-16 md:pb-0` is the same single-source idea vertically: `PageShell`
     * already supplies `md:pb-8`, so the wrapper only adds clearance where
     * `PageShell` has none â€” on a phone, where the bottom nav would otherwise
     * sit over the last row.
     */
    <div className="w-full pb-16 md:pb-0">
      {/* Footer Modals */}
      {showChangelog && <ChangelogModal handleClose={() => setShowChangelog(false)} />}
      {showHallOfFame && <HallOfFameModal handleClose={() => setShowHallOfFame(false)} />}
      {showTeam && <TeamModal handleClose={() => setShowTeam(false)} />}

      {/* Detail sheets â€” bottom sheets instead of the desktop Modal so the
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
              if (!ept)
                return <p className="text-sm text-zinc-500 dark:text-zinc-400">No EPT schedule data available.</p>;
              const msg = ept.message || ept.messages?.warning || ept.messages?.success;
              const tables = Array.isArray(ept.tables) ? ept.tables : [];
              if (tables.length === 0 && msg) {
                return (
                  <div className="p-4 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-sm font-medium">
                    {msg}
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {msg && (
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-sm">
                      {msg}
                    </div>
                  )}
                  {tables.map((t: any, ti: number) => {
                    const headers = t.headers || (t.rows?.[0] ? Object.keys(t.rows[0]) : []);
                    return (
                      <div
                        key={ti}
                        className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden"
                      >
                        {t.caption && (
                          <div className="px-3 py-2 text-xs font-semibold bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200/80 dark:border-zinc-800">
                            {t.caption}
                          </div>
                        )}
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-zinc-50 dark:bg-zinc-950/50">
                                {headers.map((h: string, i: number) => (
                                  <th
                                    key={i}
                                    className="px-3 py-2 text-left font-bold text-zinc-500 uppercase tracking-wider"
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                              {(t.rows || []).map((row: any, ri: number) => (
                                <tr key={ri}>
                                  {headers.map((h: string, ci: number) => (
                                    <td
                                      key={ci}
                                      className="px-3 py-2 text-zinc-800 dark:text-zinc-200 whitespace-nowrap"
                                    >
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
          accent="bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300"
          closeLabel="Cancel"
        >
          <div className="space-y-4 pb-2">
            <div className="space-y-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Removed</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-200">
                <li>Saved VTOP, Moodle, library and VITOL logins on this device</li>
                <li>The active VTOP and EventHub sessions</li>
              </ul>
            </div>
            <div className="space-y-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Kept</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-200">
                <li>Tasks, FFCS plans and friends</li>
                <li>Settings, theme and the cached timetable</li>
              </ul>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setForgetConfirmOpen(false)}
                className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-4 py-2.5 text-sm font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmForgetCredentials}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white hover:bg-red-700 cursor-pointer"
              >
                Forget logins and sign out
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      {/* â”€â”€ Settings: one hub â†’ section flow for every breakpoint â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
          One `PageShell` for the whole flow, so the header â€” eyebrow, title,
          subtitle, back button â€” is described in one place and a section is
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
          <ScreenFrame screenId="settings">
            <PageShell
              eyebrow="Settings"
              title={sec?.label ?? drill?.label ?? "Settings"}
              subtitle={sec ? sec.subtitle : drill ? drill.subtitle : "Categories, appearance, sync and account"}
              onBack={screens.canGoBack ? screens.back : undefined}
            >
              <SubpageScreen id={screens.screen}>
                {activeSection === null ? (
                  /* `space-y-6` is load-bearing here, not decoration.
                   *
                   * `PageShell`'s own `space-y-6` only separates the header from
                   * the screen body â€” `SubpageScreen` itself is a bare animated
                   * wrapper with no spacing utility, so its children default to
                   * zero gap. That left the search field flush against the first
                   * section row and the shortcuts button flush against the last
                   * one, and because `LIST_SHELL` draws dividers between its rows
                   * it read as those controls being *part* of the list rather than
                   * beside it. Same rhythm as the rest of the page. */
                  <div className="space-y-6">
                    {/* Search lives here, on the hub, and only here. It drives
                      `filteredSections`, which is read exclusively by the hub
                      branch â€” a section renders `getSectionContent` and never
                      consults it. While this field sat in the page-level header
                      it appeared over every section too, where typing into it
                      appeared to do nothing. */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search all settings, credentials, profile, themes, semesters..."
                        className="w-full pl-9 pr-4 py-2 text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 rounded-xl text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear search"
                          className="absolute right-3 top-1/2 -translate-y-1/2 hit-expand p-1 text-zinc-400 hover:text-zinc-600 text-xs"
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
                        {/* Rows, not tiles â€” the same `ListShell` / row / `ListRowText` /
                  value + chevron shape the course sub-page's overview uses
                  (`CourseDetailSubpage.tsx`). The 2-up tile grid this replaced
                  forced a line-clamped subtitle per card, truncated every
                  category name to three words on a phone, and had nowhere to put
                  the current value. */}
                        {/* The empty `ListShell` is only rendered when there is something
                  to put in it â€” otherwise a search with no hits drew a bare
                  2px-bordered box above the "no match" panel. */}
                        {filteredSections.filter((sec) => sec.group).length > 0 ? (
                          GROUP_ORDER.map((group) => {
                            const rows = filteredSections.filter((sec) => sec.group === group);
                            if (rows.length === 0) return null;
                            return (
                              <div key={group} className="space-y-2">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1">
                                  {group}
                                </h3>
                                <ListShell>
                                  {rows.map((sec) => {
                                    const Icon = sec.icon;
                                    const summary = sectionSummary[sec.id];
                                    return (
                                      <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => screens.go(sec.id)}
                                        className={`${LIST_ROW} cursor-pointer active:bg-zinc-100/70 dark:active:bg-zinc-800/60`}
                                      >
                                        <div className={`${ICON_WELL} ${sec.iconBg} ${sec.iconColor}`}>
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
                                              "text-sm font-black font-outfit tracking-tight leading-none truncate max-w-24 sm:max-w-32",
                                              summary.tone === "emerald"
                                                ? "text-emerald-600 dark:text-emerald-400"
                                                : summary.tone === "red"
                                                  ? "text-red-600 dark:text-red-400"
                                                  : summary.tone === "amber"
                                                    ? "text-amber-600 dark:text-amber-400"
                                                    : "text-zinc-700 dark:text-zinc-200",
                                            )}
                                          >
                                            {summary.value}
                                          </span>
                                          <ChevronRight className="w-4 h-4 text-zinc-400" />
                                        </div>
                                      </button>
                                    );
                                  })}
                                </ListShell>
                              </div>
                            );
                          })
                        ) : (
                          <EmptyPanel
                            icon={<Search className="h-7 w-7" />}
                            title="No settings match"
                            description={`Nothing matches "${searchQuery}". Try a different word.`}
                          />
                        )}

                        {/* Quick actions */}
                        <div className="space-y-2">
                          <GhostButton onClick={onOpenShortcutsHelp} className="w-full justify-center py-2.5">
                            <Keyboard size={14} className="text-indigo-500" />
                            <span>Keyboard Hotkeys &amp; Shortcuts</span>
                          </GhostButton>
                          <button
                            onClick={handleLogOutRequest}
                            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/40 text-sm font-bold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                          >
                            <LogOut size={14} />
                            <span>Sign Out of Account</span>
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
          </ScreenFrame>
        );
      })()}
    </div>
  );
}
