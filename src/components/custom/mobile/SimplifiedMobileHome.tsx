"use client";

import { formatPercent } from "@/lib/percent";
import { totalCreditsEarned } from "@/lib/credits";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { lastInstructionalDay, type ExamPaper, type SemesterDay } from "@/lib/ics";
import { CalendarExportSheet, ShareImageSheet } from "./TimetableExportSheets";
import HomeShortcuts from "./HomeShortcuts";
import ExamWeekCard from "./ExamWeekCard";
import { examWeek, planStudyTasks } from "@/lib/examPrep";
import { createTask } from "@/lib/tasksStorage";
import { isMacPlatform } from "@/lib/shortcuts";
import { courseDisplayName } from "./courseDisplayName";
import PullToRefresh from "../shared/PullToRefresh";
import MessToday from "./MessToday";
import HomeNudge from "./HomeNudge";
import config from "../../../../config.json";
import { LAST_SYNC_EVENT, readLastSyncAt, useSyncSession } from "@/lib/sync-engine/sync-session";
import { getSyncFailures, getSyncTimes, openFailure, STALE_AFTER_MS, subscribeSyncTimes } from "@/lib/syncTimes";
import { useAppBadge } from "@/lib/useAppBadge";
import WeekView, { type WeekPlan } from "../timetable/WeekView";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { assignCourseAccents, courseAccent } from "@/lib/courseColors";
import React, { Fragment, useState, useEffect, useMemo, useCallback, useRef, useSyncExternalStore } from "react";
import {
  Clock,
  MapPin,
  RefreshCcw,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Calendar as CalendarIcon,
  Search,
  Bug,
  UserSearch,
  UsersRound,
  Sun,
  Building,
  DoorOpen,
  WifiOff,
  X,
  ChevronDown,
  CalendarDays,
  PenLine,
  Gauge,
  BadgeCheck,
  ArrowLeft,
  BarChart3,
  Utensils,
  ListTodo,
  CalendarPlus,
  Share2,
  Fingerprint,
  GraduationCap,
} from "lucide-react";
import { getAssetPath } from "@/lib/utils";

import { AnimatePresence, m } from "framer-motion";
import {
  buildAttendanceDayCardsMap,
  AttendanceDay,
  ATTENDANCE_DAYS,
  parseAttendanceTime,
  getAttendanceTimeRange,
} from "@/lib/attendanceTimetable";
import { summariseAttendance } from "@/lib/attendanceSummary";
import { withRegisteredCourseFallback } from "@/lib/registeredCourses";
import { shouldShowGpa, shouldShowProfilePhoto } from "@/lib/settingsVisibility";
import { analyzeAllCalendars } from "@/lib/analyzeCalendar";
import { buildExamRows, classifyExamState } from "@/lib/examSchedule";
import {
  buildEnrichedCalendars,
  CALENDAR_TYPES,
  dateKey,
  hasClasses,
  isExamDay as calendarIsExamDay,
} from "@/lib/calendarDay";
import { isLabFatMarked, labFatPapersByDate, labSlotTokens, type LabFatPaper } from "@/lib/labFatWeek";
import { TEXT_BLOCK } from "@/lib/uiTokens";
import { cn } from "@amazecontinuityprojects/amazeui";
import { ICON_BUTTON, TONE_BADGE, TONE_ICON_TILE } from "@/lib/uiTokens";
import { facultyDisplayName, facultyTitleCase, greetingName, shortCourseName } from "@/lib/displayNames";
import { privacyCategories, type PrivacyCategory } from "@/lib/privacyMode";
import BrandLogo from "../shared/BrandLogo";
import DesktopCourseDetail from "../attendance/DesktopCourseDetail";
import BiometricLogSubpage from "./BiometricLogSubpage";
import BottomSheet from "../shared/BottomSheet";
import { useSyncTrigger } from "../shared/useSyncTrigger";
import { useCarouselAutoplayPolicy } from "../tasks/useCarouselAutoplayPolicy";
import {
  EmptyPanel,
  IconButton,
  InsightCarousel,
  StatTile,
  ListShell,
  useCarousel,
  useHorizontalSwipe,
  type InsightSlide,
  OptionPicker,
  SegmentedControl,
} from "../shared/primitives";
import { useAtom, useSetAtom, useAtomValue } from "jotai";
import PwaInstallCard from "@/components/custom/shared/PwaInstallCard";
import {
  demoModeAtom,
  isFeedbackModalOpenAtom,
  predictorStartCourseAtom,
  feedbackModalCategoryAtom,
  unifiedIdentityAtom,
  unifiedAcademicsAtom,
} from "@/store";
import { tasksAtom } from "@/store/dataAtoms";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import type { NormalizedCourse, UnifiedUserIdentity } from "@/types";
import { classTaskSummary, tasksForDay, isDueOnDay } from "@/lib/taskMatch";
import { weekStripExamNote, weekStripTitle } from "@/lib/weekStrip";
import TaskBadge from "../tasks/TaskBadge";
import { KIND_CONFIG } from "../tasks/TaskCard";
import { parseCachedCourses, type FreeRoomCourse } from "@/lib/freeClassrooms";
import { loadCourseCatalog } from "@/lib/courseCatalog";
import { facultyGroupKey } from "../exams/FFCS/logic/facultyGroups";
import { getSelectedFinalSemesterId, mapToFinalSemesterId } from "@/lib/ffcsReports";
import { useDayKey, useNow, useNowHour, useNowMinute } from "@/lib/useNow";
import { clickable } from "@/lib/a11y";
import { GHOST_BUTTON } from "@/lib/uiTokens";

interface SimplifiedMobileHomeProps {
  attendanceData: any;
  marksData: any;
  hostelData: any;
  registeredEvents?: any[];
  moodleData?: any[];
  calendarData?: any;
  ScheduleData?: any;
  settings: any;
  setSettings: any;
  IDs: any;
  setActiveTab: (tab: string) => void;
  setActiveSubTab: (tab: string) => void;
  setHostelActiveSubTab?: (tab: string) => void;
  setActiveAttendanceSubTab: (tab: string) => void;
  setActiveProfileSubTab?: (tab: string) => void;
  setActiveToolsSubTab?: (tab: string) => void;
  handleReloadRequest: (semesterId?: string) => Promise<void>;
  onOpenCommandPalette: () => void;
  profileData?: any;
  ODhoursData?: any;
  setGradesDisplayIsOpen?: (open: boolean) => void;
  setODhoursIsOpen?: (open: boolean) => void;
}

/**
 * A lab slot whose class hour has been taken over by its Lab FAT paper.
 *
 * Collapsed by default — the slot line (paper + slot + time + venue) is what
 * the student scans; the session, reporting time and seat sit behind the
 * disclosure, exactly like the exam schedule page's rows. Renders in the
 * timetable's slot list, in the place of the lab class it replaces.
 */
function LabFatExamSlot({
  paper,
  time,
  onHallDetails,
}: {
  paper: LabFatPaper;
  time?: string;
  onHallDetails: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = `labfat-${paper.courseCode}-${paper.slot}`;
  return (
    <div className="rounded-2xl border border-border-ink shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Lab FAT exam slot ${paper.slot} — ${paper.courseTitle || paper.courseCode}`}
        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer rounded-xl hover:bg-surface-secondary/60 transition-colors"
      >
        <div className={TEXT_BLOCK}>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-coral text-white shadow-xs shrink-0">
              Lab FAT
            </span>
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-danger-surface text-danger-foreground border border-border-ink shrink-0">
              {paper.slot}
            </span>
            <h3 className="text-sm font-bold text-text-heading font-outfit truncate">
              {paper.courseTitle || paper.courseCode}
            </h3>
          </div>
          <div className="mt-1 flex items-center gap-3 text-xs text-text-muted font-semibold min-w-0">
            <span className="inline-flex items-center gap-1 shrink-0">
              <Clock className="w-3.5 h-3.5 text-danger-foreground" />
              {paper.examTime || time || "Time TBA"}
            </span>
            <span className="inline-flex items-center gap-1 truncate">
              <Building className="w-3.5 h-3.5 text-danger-foreground shrink-0" />
              {paper.venue || "Venue TBA"}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-text-muted shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3.5 pt-2.5 border-t border-border-ink grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <p className="text-text-muted">
                Session <span className="block font-bold text-text-primary">{paper.examSession || "—"}</span>
              </p>
              <p className="text-text-muted">
                Reporting <span className="block font-bold text-text-primary">{paper.reportingTime || "—"}</span>
              </p>
              <p className="text-text-muted">
                Seat{" "}
                <span className="block font-bold text-text-primary">{paper.seatNo ? `No. ${paper.seatNo}` : "—"}</span>
              </p>
              <button type="button" onClick={onHallDetails} className={`${GHOST_BUTTON} self-center justify-self-end`}>
                Hall Details
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TimeBasedGreeting() {
  const hour = useNowHour();
  // Easter egg: up between 1 and 4 am.
  if (hour >= 1 && hour < 5) return <>Shouldn&apos;t you be asleep</>;
  if (hour < 12) return <>Good morning</>;
  if (hour < 17) return <>Good afternoon</>;
  return <>Good evening</>;
}

const EMPTY_SYNC_STATUS = {};

/** Compact status for the sync controls, updated from the last successful sync. */
function SyncTimestamp({ id }: { id: string }) {
  const now = useNow();
  const session = useSyncSession();
  const times = useSyncExternalStore(subscribeSyncTimes, getSyncTimes, () => EMPTY_SYNC_STATUS);
  const failures = useSyncExternalStore(subscribeSyncTimes, getSyncFailures, () => EMPTY_SYNC_STATUS);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const read = () => setAt(readLastSyncAt());
    read();
    window.addEventListener(LAST_SYNC_EVENT, read);
    return () => window.removeEventListener(LAST_SYNC_EVENT, read);
  }, []);
  const failed = session.outcome === "error" || !!openFailure(Object.keys(failures), times, failures);
  if (!at && !failed) return <span id={id} className="sr-only" />;
  const mins = at ? Math.max(0, Math.floor((now.getTime() - at) / 60_000)) : 0;
  const count = mins < 60 ? mins : mins < 60 * 24 ? Math.floor(mins / 60) : Math.floor(mins / (60 * 24));
  const unit = mins < 60 ? "minute" : mins < 60 * 24 ? "hour" : "day";
  const compact = !at ? "Failed" : mins < 1 ? "now" : `${count}${mins < 60 ? "m" : mins < 60 * 24 ? "h" : "d"}`;
  const age = mins < 1 ? "just now" : `${count} ${unit}${count === 1 ? "" : "s"} ago`;
  const stale = !!at && now.getTime() - at > STALE_AFTER_MS;
  const description = failed
    ? at
      ? `Last sync failed; last successful sync ${age}`
      : "Last sync failed"
    : `Last synced ${age}${stale ? "; sync is stale" : ""}`;
  return (
    <span
      id={id}
      className="inline-flex items-center gap-1 whitespace-nowrap font-label text-xs font-semibold normal-case"
    >
      <span className="sr-only">{description}</span>
      <span
        aria-hidden
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full ring-1 ring-border-ink",
          failed ? "bg-danger" : stale ? "bg-warning" : "bg-mint",
        )}
      />
      <span aria-hidden>{compact}</span>
    </span>
  );
}

function LiveClassBadge({ time, detailed = false }: { time: string; detailed?: boolean }) {
  const now = useNow();
  const [, end] = String(time || "")
    .split("-")
    .map((value) => value.trim());
  const minutesLeft = Math.max(0, parseAttendanceTime(end) - (now.getHours() * 60 + now.getMinutes()));

  // Ink on mint with the brand edge (was white on emerald, 2.5:1), and the
  // minutes always say "left" (critique: "LIVE (23M)" read as ambiguous).
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border-2 border-obsidian bg-mint font-mono text-xs font-bold uppercase tracking-[0.04em] text-obsidian ${
        detailed ? "px-2 py-0.5" : "px-1.5"
      }`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-obsidian motion-safe:animate-pulse" />
      Live · {minutesLeft} min left
    </span>
  );
}

function LiveClassProgress({
  time,
  variant,
}: {
  time: string;
  variant: "compact-background" | "compact-bar" | "detailed-background" | "detailed-bar";
}) {
  const now = useNow();
  const [start, end] = String(time || "")
    .split("-")
    .map((value) => parseAttendanceTime(value.trim()));
  const duration = Math.max(1, end - start);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const progressPct = Math.min(100, Math.max(0, ((currentMinutes - start) / duration) * 100));

  // The fill had no colour (a bulk restyle removed its classes), so a live
  // class showed no progress (user report). Mint wash + a solid edge at "now".
  // A wash behind the text clashed with it (owner screenshot: the fill's edge
  // cut through the title and badge). Now a 4px progress line along the card's
  // bottom edge, so text always sits on the plain card.
  if (variant === "compact-background" || variant === "detailed-background") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-mint/25">
        <div
          className="h-full bg-mint transition-[width] duration-700 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    );
  }

  return (
    <div
      className={
        variant === "compact-bar"
          ? "w-full bg-surface-secondary h-1 rounded-full overflow-hidden"
          : "w-full bg-surface-secondary h-1.5 rounded-full overflow-hidden mt-1"
      }
    >
      <div
        className="h-full rounded-full bg-mint transition-[width] duration-200 ease-linear motion-reduce:transition-none"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  );
}

const HomeInsightCarousel = React.memo(function HomeInsightCarousel({ slides }: { slides: readonly InsightSlide[] }) {
  // A shortage leads the slides; it stays until swiped (critique
  // 2026-11-22: "am I short anywhere?" showed only a third of the time).
  const holdShortage = slides[0]?.id === "alerts";
  const autoplayMs = useCarouselAutoplayPolicy();
  const carousel = useCarousel(slides.length, holdShortage ? 0 : autoplayMs);
  return (
    <InsightCarousel
      slides={slides}
      carousel={carousel}
      ariaLabel="Rotating insights"
      // Tighter than the old 144px card (team review: padding excessive).
      className="min-w-0 !p-3 sm:!p-3.5 !shadow-brutal-sm"
      height="h-32"
      compactDots
      fixedFooter
      wrapSub
    />
  );
});

const dayNames: AttendanceDay[] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** Monday to Sunday of the week `offset` weeks from now. */
function weekDates(offset: number): Date[] {
  const now = new Date();
  const monday = now.getDate() + offset * 7 - ((now.getDay() + 6) % 7);
  return ATTENDANCE_DAYS.map(
    (_, i) => new Date(now.getFullYear(), now.getMonth(), monday + i, now.getHours(), now.getMinutes()),
  );
}

export default function SimplifiedMobileHome({
  attendanceData,
  marksData,
  hostelData,
  registeredEvents = [],
  moodleData = [],
  calendarData,
  ScheduleData,
  settings,
  setSettings,
  IDs,
  setActiveTab,
  setActiveSubTab,
  setActiveProfileSubTab,
  setActiveToolsSubTab,
  setHostelActiveSubTab,
  handleReloadRequest,
  onOpenCommandPalette,
  profileData: profileDataProp,
  ODhoursData,
  setGradesDisplayIsOpen,
  setODhoursIsOpen,
}: SimplifiedMobileHomeProps) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [tasks, setTasks] = useAtom(tasksAtom);
  const setIsFeedbackOpen = useSetAtom(isFeedbackModalOpenAtom);
  const setFeedbackCategory = useSetAtom(feedbackModalCategoryAtom);
  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
  const isDemoMode = useAtomValue(demoModeAtom);
  const [cachedProfile, setCachedProfile] = useState<any>(profileDataProp || null);
  const currentMinute = useNowMinute();
  const minuteNow = useMemo(() => new Date(currentMinute * 60_000), [currentMinute]);
  const todayKey = useDayKey();
  const [weekOffset, setWeekOffset] = useState(0);
  /**
   * Which edge the visible week slid in from.
   *
   * Set by `goToWeek` and nowhere else, in the same batch as `weekOffset`, so
   * the entering week is already animating the right way on its first frame.
   * Two pieces of state that each remember "how we got here" and are updated
   * separately is the bug that makes a carousel animate backwards.
   */
  const [weekSlideDir, setWeekSlideDir] = useState<1 | -1>(1);
  const [showTimetableModal, setShowTimetableModal] = useState(false);
  const [showBiometricLog, setShowBiometricLog] = useState(false);

  // Timetable sheet registers itself for system back via BottomSheet.

  const activeSemesterId = useMemo(
    () => mapToFinalSemesterId(settings?.currSemesterID) ?? getSelectedFinalSemesterId(),
    [settings?.currSemesterID],
  );

  // Paint first: the cached FFCS catalogue can be hundreds of KB of JSON, so
  // parsing it in a useState initializer blocked the home screen's first frame.
  const [reportCourses, setReportCourses] = useState<FreeRoomCourse[]>([]);

  useEffect(() => {
    let cancelled = false;
    try {
      const cached =
        getTypedStorageItem(`ffcs_raw_courses_${activeSemesterId}` as any) || getTypedStorageItem("ffcs_raw_courses");
      setReportCourses(parseCachedCourses(cached as any));
    } catch {
      /* unreadable cache: the catalog below still loads */
    }
    (async () => {
      try {
        const parsed = await loadCourseCatalog(activeSemesterId);
        if (!cancelled && parsed.length > 0) {
          setReportCourses(parsed);
          try {
            setTypedStorageItem(`ffcs_raw_courses_${activeSemesterId}` as any, parsed as any);
          } catch {}
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSemesterId]);

  const facultyErpLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of reportCourses) {
      if (!c.ERP_ID) continue;
      if (c.CLASS_ID) {
        map.set(`class:${c.CLASS_ID.toUpperCase()}`, c.ERP_ID);
      }
      if (c.CODE) {
        const code = c.CODE.toUpperCase();
        if (c.SLOT) {
          map.set(`code_slot:${code}:${c.SLOT.toUpperCase()}`, c.ERP_ID);
        }
        if (c.FACULTY) {
          map.set(`code_fac:${code}:${facultyGroupKey(c.FACULTY)}`, c.ERP_ID);
        }
      }
      if (c.FACULTY) {
        map.set(`fac:${facultyGroupKey(c.FACULTY)}`, c.ERP_ID);
      }
    }
    return map;
  }, [reportCourses]);

  const getFacultyErp = useCallback(
    (cls: any): string | undefined => {
      if (cls?.employeeId) return cls.employeeId;
      if (cls?.classId) {
        const hit = facultyErpLookup.get(`class:${String(cls.classId).toUpperCase()}`);
        if (hit) return hit;
      }
      if (cls?.courseCode) {
        const code = String(cls.courseCode)
          .toUpperCase()
          .replace(/\([LPT]\)$/i, "");
        if (cls?.slotName) {
          const hit = facultyErpLookup.get(`code_slot:${code}:${String(cls.slotName).toUpperCase()}`);
          if (hit) return hit;
        }
        if (cls?.faculty) {
          const hit = facultyErpLookup.get(`code_fac:${code}:${facultyGroupKey(cls.faculty)}`);
          if (hit) return hit;
        }
      }
      if (cls?.faculty) {
        const hit = facultyErpLookup.get(`fac:${facultyGroupKey(cls.faculty)}`);
        if (hit) return hit;
      }
      return undefined;
    },
    [facultyErpLookup],
  );

  const handleOpenFreeClassrooms = () => {
    setActiveTab("free-class");
  };

  const handleOpenFacultySchedule = (facultyNameOrErp?: string | React.MouseEvent) => {
    if (typeof facultyNameOrErp === "string" && facultyNameOrErp.trim()) {
      const clean = facultyNameOrErp.trim();
      if (/^\d{3,}$/.test(clean) || clean.startsWith("erp:")) {
        setTypedStorageItem("faculty_schedule_target_erp", clean.replace(/^erp:/, ""));
      } else {
        setTypedStorageItem("faculty_schedule_target_name", clean);
      }
    }
    // Home launches count only the reader's *enrolled* faculties — the picks
    // they made in the /ffcs planner are a plan, not this screen's courses.
    setTypedStorageItem("faculty_schedule_source", "home");
    setActiveTab("faculty-schedule");
  };

  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);

  const handleCourseClick = (courseCode: string) => {
    if (!courseCode) return;
    const cleanCode = String(courseCode)
      .replace(/\([LPT]\)$/i, "")
      .trim();

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;

    if (isDesktop) {
      // In desktop mode, clicking a class displays its side view pane.
      // If clicking the already selected course, navigate to full dashboard.
      const isAlreadySelected = selectedCourseCode && cleanCode.toUpperCase() === selectedCourseCode.toUpperCase();

      if (isAlreadySelected) {
        try {
          setTypedStorageItem("course_dashboard_target", cleanCode);
          setTypedStorageItem("course_dashboard_tab", "overview");
        } catch {}
        setActiveTab("academics");
        setActiveSubTab("course-dashboard");
      } else {
        setSelectedCourseCode(cleanCode);
      }
    } else {
      // Mobile mode: directly navigate to course dashboard
      try {
        setTypedStorageItem("course_dashboard_target", cleanCode);
        setTypedStorageItem("course_dashboard_tab", "overview");
      } catch {}
      setActiveTab("academics");
      setActiveSubTab("course-dashboard");
    }
  };

  // Carousel slide index for the dynamic secondary stat card

  // Determine current day of week
  const todayDayIndex = new Date().getDay();
  const todayDayCode: AttendanceDay = dayNames[todayDayIndex];

  const [selectedDay, setSelectedDay] = useState<AttendanceDay>(todayDayCode);
  const [exportSheet, setExportSheet] = useState<"calendar" | "image" | null>(null);

  /**
   * The only way the visible week changes.
   *
   * Three callers used to write `setWeekOffset` directly — the two chevrons, the
   * "This Week" reset, and now a swipe — and only two of them could know which
   * way the strip was travelling. Routing them all through here means the
   * animation direction is derived from the change, not remembered alongside
   * it.
   */
  const goToWeek = useCallback((next: number, dir: 1 | -1) => {
    setWeekSlideDir(dir);
    setWeekOffset(next);
  }, []);

  /** A drag across the strip pages it, exactly as the chevrons do. */
  const weekSwipe = useHorizontalSwipe({
    onNext: () => goToWeek(weekOffset + 1, 1),
    onPrev: () => goToWeek(weekOffset - 1, -1),
  });

  const [satOverride] = useState<string>(() => {
    // No setting means Saturday is a real Saturday, not Monday's timetable.
    // The other timetable screens (ToolsTab, DashboardAttendanceFeature) fall
    // back to "SAT" too; a per-date day order still wins via effectiveTimetableDay.
    return getTypedStorageItem("saturday_timetable_override") || "SAT";
  });

  const pillStyle: "compact" | "detailed" = settings?.timetablePillStyle || "compact";

  // Sync profile info
  useEffect(() => {
    if (profileDataProp) {
      setCachedProfile(profileDataProp);
      return;
    }
    if (unifiedIdentity?.name || unifiedIdentity?.photo) {
      setCachedProfile({
        name: unifiedIdentity.name,
        image: unifiedIdentity.photo,
        regNo: unifiedIdentity.regNumber,
      });
      return;
    }
    try {
      const storedProfile = getTypedStorageItem("profile") as any;
      const storedImages = getTypedStorageItem("profileImages") as any;
      const image =
        storedProfile?.image ||
        storedProfile?.photo ||
        storedProfile?.photoBase64 ||
        storedImages?.student?.photoBase64 ||
        storedImages?.profile?.photoBase64 ||
        storedImages?.studentPhoto;
      setCachedProfile(image ? { ...storedProfile, image } : storedProfile);
    } catch {
      setCachedProfile(null);
    }
  }, [profileDataProp, unifiedIdentity]);

  const handleRefresh = useCallback(async () => {
    setIsSpinning(true);
    await handleReloadRequest();
    window.setTimeout(() => setIsSpinning(false), 600);
  }, [handleReloadRequest]);

  const { isOffline, triggerSync: handleSyncClick } = useSyncTrigger(handleRefresh);
  // "⌘K" only on Apple devices; Windows and Linux press Ctrl+K.
  const [shortcutHint, setShortcutHint] = useState("Ctrl K");
  useEffect(() => setShortcutHint(isMacPlatform() ? "⌘K" : "Ctrl K"), []);

  // A nickname the student chose wins as typed; otherwise greet by first name
  // (VTOP's full-caps legal name truncated on phones).
  const profileName =
    settings?.friendlyName ||
    greetingName(cachedProfile?.name) ||
    unifiedIdentity?.name ||
    unifiedIdentity?.friendlyName ||
    IDs?.VtopUsername ||
    unifiedIdentity?.regNumber ||
    "Student";
  const profileImage =
    cachedProfile?.image || cachedProfile?.photo || cachedProfile?.photoBase64 || unifiedIdentity?.photo;
  const shouldDisplayProfilePhoto = shouldShowProfilePhoto(settings);
  const shouldDisplayGpa = shouldShowGpa(settings);
  const rawTargetAttendance = Number(settings?.targetAttendance);
  const targetAttendancePct =
    Number.isFinite(rawTargetAttendance) && rawTargetAttendance > 0 ? rawTargetAttendance : 75;

  // Attendance records from props or unifiedAcademics atom fallback
  const attendanceList = useMemo(() => {
    if (attendanceData?.attendance && Array.isArray(attendanceData.attendance)) {
      return attendanceData.attendance;
    }
    if (unifiedAcademics?.courses && Array.isArray(unifiedAcademics.courses)) {
      return unifiedAcademics.courses.map((c: NormalizedCourse) => ({
        courseCode: c.code,
        courseTitle: c.title,
        slotName: c.slotDisplay,
        totalClasses: c.attendance?.totalClasses ?? 0,
        attendedClasses: c.attendance?.attendedClasses ?? 0,
        attendancePercentage: String(c.attendance?.attendancePercentage ?? 0),
        viewLink: c.attendance?.history ?? [],
      }));
    }
    return [];
  }, [attendanceData?.attendance, unifiedAcademics?.courses]);

  // Overall attendance — the app's one formula, shared with the calendar page so
  // two screens can never show different percentages for the same student.
  // One distinct stripe colour per course this semester (same as Academics).
  useMemo(() => assignCourseAccents((attendanceList ?? []).map((c: any) => c?.courseCode)), [attendanceList]);

  const overallAttendance = useMemo(
    () => summariseAttendance(attendanceList, targetAttendancePct),
    [attendanceList, targetAttendancePct],
  );

  // Approved OD Hours
  const totalODHours = useMemo(() => {
    if (!ODhoursData || ODhoursData.length === 0 || !ODhoursData[0]?.courses) return 0;
    return ODhoursData.reduce((sum: number, day: any) => sum + (Number(day?.total) || 0), 0);
  }, [ODhoursData]);

  // Critical Courses count (< target attendance)
  const criticalCount = useMemo(() => {
    if (!attendanceList || !Array.isArray(attendanceList)) return 0;
    return attendanceList.filter((c: any) => {
      if (!c) return false;
      const slot = String(c.slotName || "")
        .trim()
        .toUpperCase();
      const code = String(c.courseCode || "")
        .trim()
        .toUpperCase();
      const total = parseInt(c.totalClasses, 10) || 0;
      if (slot.includes("NULL") || slot === "NIL" || code === "NIL" || total === 0) return false;
      const pct = parseFloat(c.attendancePercentage);
      return !isNaN(pct) && pct < targetAttendancePct;
    }).length;
  }, [attendanceList, targetAttendancePct]);

  // The course furthest below the line, named on the shortage tile
  // (critique #11: "3 Low" said nothing about which course to attend).
  const worstCourse = useMemo(() => {
    if (!Array.isArray(attendanceList)) return null;
    let worst: { title: string; pct: number } | null = null;
    for (const c of attendanceList) {
      if (!c) continue;
      const slot = String(c.slotName || "")
        .trim()
        .toUpperCase();
      const total = parseInt(c.totalClasses, 10) || 0;
      if (slot.includes("NULL") || slot === "NIL" || total === 0) continue;
      const pct = parseFloat(c.attendancePercentage);
      if (isNaN(pct) || pct >= targetAttendancePct) continue;
      if (!worst || pct < worst.pct) worst = { title: String(c.courseTitle || c.courseCode || ""), pct };
    }
    return worst;
  }, [attendanceList, targetAttendancePct]);

  // Installed app: the number of low-attendance courses on the app icon
  // (cleared when none are low, and in demo mode).
  useAppBadge(isDemoMode ? 0 : criticalCount);

  // Parsed academic calendar events
  const analyzedCalendarResults = useMemo(() => {
    if (!calendarData?.calendars) return [];
    try {
      return analyzeAllCalendars(calendarData.calendars).results || [];
    } catch {
      return [];
    }
  }, [calendarData]);

  // Flattened exams schedule, with per-paper start/end resolved.
  const examSchedule = ScheduleData?.Schedule || ScheduleData?.schedule;
  const scheduleRows = useMemo(() => buildExamRows(examSchedule), [examSchedule]);

  // Lab FAT papers, joined to the calendar's LAB FAT day marks (see
  // lib/labFatWeek). Both payloads are already fetched; this is the join that
  // lets a lab slot say it has become its own exam.
  const labFatByDate = useMemo(
    () => labFatPapersByDate(ScheduleData?.Schedule || ScheduleData?.schedule, calendarData?.calendars),
    [ScheduleData, calendarData],
  );

  const allExams = useMemo(
    () => scheduleRows.map((r) => ({ ...r.raw, examCategory: r.examType, date: r.date })),
    [scheduleRows],
  );

  // Keep the schedule list stable while reclassifying the next exam once per minute.
  const nextUpcomingExam = useMemo(
    () => scheduleRows.find((row) => classifyExamState(row.date, row.endAt, minuteNow) !== "past") ?? null,
    [scheduleRows, minuteNow],
  );

  // Exam week (backlog #40) and revision tasks (#44).
  const examWeekInfo = useMemo(() => examWeek(scheduleRows, minuteNow), [scheduleRows, minuteNow]);
  const studyDrafts = useMemo(
    () => (examWeekInfo ? planStudyTasks(scheduleRows, tasks, minuteNow) : []),
    [examWeekInfo, scheduleRows, tasks, minuteNow],
  );
  const openTasks = () => {
    setActiveTab("tools");
    setActiveToolsSubTab?.("tasks");
  };

  // Next upcoming moodle deadline
  const nextMoodleDeadline = useMemo(() => {
    if (!moodleData || moodleData.length === 0) return null;
    const now = new Date().getTime();
    const sorted = [...moodleData]
      .filter((t: any) => t.dueDate && !t.hidden)
      .map((t: any) => ({ ...t, timestamp: new Date(t.dueDate).getTime() }))
      .filter((t: any) => t.timestamp > now)
      .sort((a: any, b: any) => a.timestamp - b.timestamp);
    return sorted[0] || null;
  }, [moodleData]);

  // Dynamic Insight Slides for the right cycling card (spacious and minimal)
  const insightSlides = useMemo(() => {
    const slides: Array<{
      id: string;
      title: string;
      headline: string;
      subline: React.ReactNode;
      badge?: string;
      badgeColor?: string;
      onClick: () => void;
    }> = [];

    // Slide 1: CGPA
    if (shouldDisplayGpa) {
      const cgpaVal = marksData?.cgpa?.cgpa ?? unifiedAcademics?.cgpa;
      const cgpaNum = Number(cgpaVal);
      slides.push({
        id: "cgpa",
        title: "CGPA",
        headline:
          cgpaVal !== undefined && cgpaVal !== null && cgpaVal !== "" && Number.isFinite(cgpaNum)
            ? cgpaNum.toFixed(2)
            : "—",
        subline: "From VTOP",
        badge: "Academic",
        onClick: () => {
          if (setGradesDisplayIsOpen) setGradesDisplayIsOpen(true);
          else {
            setActiveTab("academics");
            setActiveSubTab("overview");
          }
        },
      });
    }

    // Slide 2: Credits
    const creditsVal = totalCreditsEarned(marksData?.cgpa ?? (unifiedAcademics?.grades as any)?.cgpa);
    slides.push({
      id: "credits",
      title: "Credits",
      headline: creditsVal !== null ? `${creditsVal} cr` : "—",
      subline: "Earned so far", // short: a 2-line caption crowded the dots (team review)
      badge: "Degree",
      onClick: () => {
        setActiveTab("academics");
        setActiveSubTab("curriculum");
      },
    });

    // Slide 3: OD Hours or Alert
    if (criticalCount > 0) {
      // Leads the carousel (unshift) so the shortage is what shows first.
      slides.unshift({
        id: "alerts",
        title: "At risk",
        headline: `${criticalCount} ${criticalCount === 1 ? "course" : "courses"}`,
        // Allow the supporting line to wrap so the course name remains readable.
        subline: worstCourse ? (
          // One run of text over the two reserved lines: the % leads, the name
          // fills the rest and is clamped by the footer, never the card.
          <span title={worstCourse.title} aria-label={`Lowest: ${Math.floor(worstCourse.pct)}%, ${worstCourse.title}`}>
            <span className="font-bold">Lowest {Math.floor(worstCourse.pct)}%</span> ·{" "}
            {courseDisplayName(worstCourse.title)}
          </span>
        ) : (
          "Attend the next classes"
        ),
        // No WARNING badge: the label and the red count already say it (critique).
        onClick: () => {
          setActiveTab("academics");
          setActiveSubTab("courses-simplified");
        },
      });
    }
    // OD always has a slide now (it used to vanish whenever a shortage
    // alert took its place; critique #13).
    {
      slides.push({
        id: "od",
        title: "On-Duty",
        headline: `${totalODHours} hrs`,
        subline: "Approved so far",
        badge: "OD",
        onClick: () => {
          setActiveTab("od");
        },
      });
    }

    // Slide 4: Upcoming Exam (if exists)
    if (nextUpcomingExam) {
      slides.push({
        id: "exam",
        title: "Next Exam",
        // The course name, not the code (user): codes mean little at a glance.
        headline: shortCourseName(nextUpcomingExam.raw.courseTitle, 14) || nextUpcomingExam.raw.courseCode,
        subline: [
          nextUpcomingExam.raw.courseTitle ? nextUpcomingExam.raw.courseCode : "",
          // "09-Dec-2026" -> "9 Dec": the year and leading zero made the line
          // wrap out of the tile (owner screenshot).
          String(nextUpcomingExam.raw.examDate || "").replace(/^0?(\d{1,2})-([A-Za-z]{3})-\d{4}$/, "$1 $2"),
          nextUpcomingExam.raw.examTime?.split("-")[0]?.trim(),
        ]
          .filter(Boolean)
          .join(" · "),
        badge: nextUpcomingExam.examType || "Exam",
        badgeColor: "bg-success-surface text-success-foreground border-border-ink",
        onClick: () => {
          setActiveTab("calendar");
        },
      });
    }

    // Slide 5: Upcoming Deadline (if exists)
    if (nextMoodleDeadline) {
      const daysLeft = Math.ceil((nextMoodleDeadline.timestamp - new Date().getTime()) / 86400000);
      slides.push({
        id: "moodle",
        title: "Assignment Due",
        headline: nextMoodleDeadline.name ? String(nextMoodleDeadline.name).slice(0, 14) : "Task Due",
        subline: `Due in ${daysLeft} day${daysLeft > 1 ? "s" : ""}`,
        badge: "Moodle",
        onClick: () => {
          setActiveTab("academics");
          setActiveSubTab("moodle");
        },
      });
    }

    return slides;
  }, [
    shouldDisplayGpa,
    marksData,
    criticalCount,
    worstCourse,
    targetAttendancePct,
    totalODHours,
    nextUpcomingExam,
    nextMoodleDeadline,
    setActiveTab,
    setActiveSubTab,
    setGradesDisplayIsOpen,
  ]);

  const statsContainerRef = useRef<HTMLDivElement>(null);
  const [statTileCount, setStatTileCount] = useState(2);

  useEffect(() => {
    const container = statsContainerRef.current;
    if (!container) return;

    const updateCount = (width: number) => {
      if (width > 0) {
        // Fits tiles of ~220px + 12px gap
        const count = Math.max(2, Math.floor((width + 12) / (220 + 12)));
        setStatTileCount(count);
      }
    };

    updateCount(container.getBoundingClientRect().width);
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(([entry]) => updateCount(entry.contentRect.width));
      observer.observe(container);
      return () => observer.disconnect();
    }

    const handleResize = () => updateCount(container.getBoundingClientRect().width);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const attendanceTile = useMemo(
    () => ({
      id: "attendance",
      label: "Attendance",
      value:
        overallAttendance.total > 0 ? `${formatPercent(overallAttendance.percentage, settings?.decimalValues)}%` : "—",
      sub: (
        <span data-private="attendance">
          {overallAttendance.total > 0 ? (
            <>
              {/* One line ("18/49 attended"): two lines wrapped untidily
                  beside the bar-style number (owner). */}
              <span className="font-bold tabular-nums">
                {overallAttendance.attended}/{overallAttendance.total}
              </span>
            </>
          ) : (
            <span className="block">No attendance yet</span>
          )}
        </span>
      ),
      // Say why: "Warning" on 79% read as an error with no reason (critique).
      badge:
        overallAttendance.status === "Warning"
          ? `Near ${targetAttendancePct}%`
          : overallAttendance.status === "Critical"
            ? `Below ${targetAttendancePct}%`
            : overallAttendance.status,
      badgeColor: undefined as string | undefined,
      privacyCategory: "attendance" as const,
      tone: overallAttendance.status === "Safe" ? "emerald" : overallAttendance.status === "Warning" ? "amber" : "red",
      blur: undefined as string | undefined,
      onClick: () => {
        setActiveTab("predictor");
      },
    }),
    [overallAttendance, settings?.decimalValues, setActiveTab, targetAttendancePct],
  );

  const secondaryTiles = useMemo(
    () =>
      insightSlides
        // Privacy Mode hiding CGPA removes the CGPA card from Home entirely
        // (Settings > Appearance & Privacy, on by default) instead of
        // covering it.
        .filter(
          (s) =>
            !(
              s.id === "cgpa" &&
              privacyCategories(settings).includes("cgpa") &&
              settings?.privacyRemoveCgpaCard !== false
            ),
        )
        .map((s) => ({
          id: s.id,
          label: s.title,
          value: s.headline,
          sub: s.subline,
          badge: s.badge,
          badgeColor: s.badgeColor,
          tone:
            s.id === "alerts"
              ? "red"
              : s.id === "cgpa"
                ? "indigo"
                : s.id === "credits"
                  ? "blue"
                  : s.id === "exam"
                    ? "emerald"
                    : s.id === "od"
                      ? "emerald"
                      : "amber",
          blur: s.id === "cgpa" && privacyCategories(settings).includes("cgpa") ? "crayon-hide" : undefined,
          privacyCategory: (s.id === "cgpa"
            ? "cgpa"
            : s.id === "credits"
              ? "credits"
              : s.id === "attendance"
                ? "attendance"
                : undefined) as PrivacyCategory | undefined,
          onClick: s.onClick,
        })),
    [
      insightSlides,
      settings,
      settings?.CGPAHidden,
      settings?.blurGrades,
      settings?.privacyMode,
      settings?.privacyCategories,
      settings?.privacyRemoveCgpaCard,
    ],
  );

  const allStatTiles = useMemo(() => [attendanceTile, ...secondaryTiles], [attendanceTile, secondaryTiles]);

  const hasStatOverflow = allStatTiles.length > statTileCount;
  const directTileCount = hasStatOverflow ? Math.max(1, statTileCount - 1) : allStatTiles.length;
  const directTiles = useMemo(() => allStatTiles.slice(0, directTileCount), [allStatTiles, directTileCount]);
  const directStatIds = useMemo(() => new Set(directTiles.map((t) => t.id)), [directTiles]);

  const overflowSlides = useMemo<InsightSlide[]>(
    () =>
      allStatTiles
        .filter((tile) => !directStatIds.has(tile.id))
        .map((tile) => ({
          id: tile.id,
          label: tile.label,
          value: tile.value,
          sub: tile.sub,
          badge: tile.badge,
          badgeClassName: tile.badgeColor,
          valueClassName: tile.id === "alerts" ? "text-xl sm:text-[26px]" : undefined,
          tone: tile.tone,
          blur: tile.blur,
          privacyCategory: tile.privacyCategory,
          onClick: tile.onClick,
        })),
    [allStatTiles, directStatIds],
  );

  const statColumnCount = directTiles.length + (overflowSlides.length > 0 ? 1 : 0);

  // All weekly timetable cards map
  const timetableMap = useMemo(() => {
    return buildAttendanceDayCardsMap(withRegisteredCourseFallback(attendanceList), undefined, satOverride);
  }, [attendanceList, satOverride]);

  const calendarMonths = useMemo(() => {
    let calendars: any[] = [];
    if (Array.isArray(calendarData)) calendars = calendarData;
    else if (Array.isArray(calendarData?.calendars)) calendars = calendarData.calendars;
    else if (calendarData?.days) calendars = [calendarData];

    const preferredType = CALENDAR_TYPES[settings?.calendarType || "ALL"].toLowerCase();
    let selectedCalendars = calendars.filter((calendar) => {
      const name = String(calendar.calendarType || calendar.title || calendar.name || "").toLowerCase();
      return name.includes(preferredType);
    });
    if (!selectedCalendars.length) selectedCalendars = calendars;

    return buildEnrichedCalendars({
      calendars: selectedCalendars,
      schedule: ScheduleData,
      moodle: moodleData,
      attendance: attendanceList,
    });
  }, [calendarData, settings?.calendarType, ScheduleData, moodleData, attendanceList]);

  // The academic calendar as the semester export reads it.
  const semesterDays = useMemo<SemesterDay[]>(
    () =>
      calendarMonths.flatMap((month) =>
        // A month with no real day types is not published yet: leave it out
        // so the export falls back to the usual week there.
        (month.days.some((day) => day.dayType !== "other") ? month.days : []).map((day) => ({
          fullDate: day.fullDate,
          classesRun: hasClasses(day),
          dayOrder: day.dayOrder ?? null,
          holidayTitle:
            day.dayType === "holiday" ? (day.events.find((e) => e.kind === "holiday")?.title ?? "Holiday") : null,
        })),
      ),
    [calendarMonths],
  );

  // The semester's first teaching day, from the academic calendar.
  const semesterFirstDay = useMemo<Date | null>(() => {
    let first: Date | null = null;
    for (const month of calendarMonths)
      for (const day of month.days)
        if (day.dayType === "instructional" && day.fullDate && (!first || day.fullDate < first)) first = day.fullDate;
    if (!first) return null;
    const d = new Date(first);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [calendarMonths]);

  // Integrated Calendar week days with accurate month-matched event detection
  /** Everything the calendar, the exam list and Moodle say about one date. */
  const describeDay = useCallback(
    (d: Date) => {
      const code = dayNames[d.getDay()];
      const todayDate = new Date();

      const isToday =
        d.getDate() === todayDate.getDate() &&
        d.getMonth() === todayDate.getMonth() &&
        d.getFullYear() === todayDate.getFullYear();

      const dayNum = d.getDate();
      const monthNum = d.getMonth();
      const monthStr = d.toLocaleDateString("en-US", { month: "short" });
      const yearNum = d.getFullYear();

      // Check for exam on this date
      const targetDateStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const targetDateEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59).getTime();

      const matchingDayExams = allExams.filter((ex) => {
        if (!ex.date) return false;
        const examTs = ex.date.getTime();
        return examTs >= targetDateStart && examTs <= targetDateEnd;
      });

      const calendarDay = calendarMonths
        .find((month) => month.year === yearNum && month.monthIndex === monthNum)
        ?.days.find((day) => day.date === dayNum);
      const holidayInfo =
        calendarDay?.dayType === "holiday" || calendarDay?.dayType === "nonInstructional"
          ? (calendarDay.events.find((event) => event.kind === "holiday" || event.kind === "working")?.title ??
            (calendarDay.dayType === "holiday" ? "Holiday" : "No classes scheduled"))
          : null;
      const detectedDayOrder = calendarDay?.dayOrder ?? null;
      const orderInfo = calendarDay?.dayOrder ? `Following the ${calendarDay.dayOrder} timetable` : null;
      const isLabFatDay = Boolean(
        calendarDay?.events.some((event) => isLabFatMarked(event.raw?.text, event.raw?.category)),
      );
      // A month the academic calendar does not cover at all (not published
      // yet, or no calendar synced) falls back to the regular weekly
      // timetable, the way upstream's Home always worked. Inside a covered
      // month, a missing day still means no classes. (User report: every day
      // read "No data" and Home listed no classes for the whole week.)
      // "Covered" means the month has real day types, not just an empty page.
      const monthCovered = calendarMonths.some(
        (month) =>
          month.year === yearNum && month.monthIndex === monthNum && month.days.some((day) => day.dayType !== "other"),
      );
      // Before the semester's first teaching day there are no classes to
      // estimate (team report: Winter, not started yet, listed the usual
      // timetable all through December).
      const beforeSemester = semesterFirstDay !== null && d.getTime() < semesterFirstDay.getTime();
      const estimated = !beforeSemester && !monthCovered && (!calendarDay || calendarDay.dayType === "other");
      const hasScheduledClasses = estimated
        ? (timetableMap[code]?.length ?? 0) > 0
        : Boolean(
            calendarDay &&
            (hasClasses(calendarDay) ||
              (isLabFatDay && (calendarDay.dayType === "instructional" || calendarDay.dayType === "semiholiday"))),
          );

      // Check for moodle deadline
      const hasDeadline = moodleData.some((t: any) => {
        if (!t.dueDate) return false;
        return new Date(t.dueDate).toDateString() === d.toDateString();
      });

      return {
        dayCode: code,
        dayNumber: dayNum,
        monthShort: monthStr,
        weekdayShort: d.toLocaleDateString("en-US", { weekday: "short" }),
        fullDate: d,
        isToday,
        exams: matchingDayExams,
        hasExam:
          (matchingDayExams.length > 0 || Boolean(calendarDay && calendarIsExamDay(calendarDay))) && !isLabFatDay,
        holidayInfo: hasScheduledClasses ? null : holidayInfo,
        detectedDayOrder,
        isInstructional: hasScheduledClasses,
        orderInfo,
        hasDeadline,
        isLabFatDay,
        beforeSemester,
        dayType: estimated ? (hasScheduledClasses ? "instructional" : "other") : (calendarDay?.dayType ?? "other"),
        estimated,
        hasClasses: hasScheduledClasses,
        isExamDay: Boolean(calendarDay && calendarIsExamDay(calendarDay)),
        labFatPapers: isLabFatDay ? (labFatByDate.get(dateKey(d)) ?? []) : [],
      };
    },
    [allExams, calendarMonths, moodleData, labFatByDate, timetableMap, semesterFirstDay],
  );

  const weekDays = useMemo(() => weekDates(weekOffset).map(describeDay), [weekOffset, describeDay]);
  /** The week we are in, whichever week the strip is showing. */
  const thisWeek = useMemo(
    () => weekDates(0).map(describeDay),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- todayKey: a new day may start a new week
    [describeDay, todayKey],
  );

  // Active selected day's detailed calendar context
  const selectedDayMeta = useMemo(() => {
    return weekDays.find((w) => w.dayCode === selectedDay) || null;
  }, [weekDays, selectedDay]);

  // Effective day code for timetable (auto-applies detected day order override if present)
  const effectiveTimetableDay: AttendanceDay = useMemo(() => {
    if (selectedDayMeta?.detectedDayOrder) {
      return selectedDayMeta.detectedDayOrder;
    }
    return selectedDay;
  }, [selectedDayMeta, selectedDay]);

  // The real current date, not the day being browsed. "…today" task labels and
  // the red test tint are gated on this.
  const viewedDayDate: Date | undefined = selectedDayMeta?.fullDate;
  const viewedDayKey = viewedDayDate
    ? `${viewedDayDate.getFullYear()}-${viewedDayDate.getMonth()}-${viewedDayDate.getDate()}`
    : null;
  const isTodayView = viewedDayKey === todayKey;
  const todayTasks = useMemo(() => {
    const chunked = tasksForDay(effectiveTimetableDay, tasks);
    if (!isTodayView || !viewedDayDate) return chunked;
    const seen = new Set(chunked.map((task) => task.id));
    const dueOnly = tasks.filter(
      (task) => task.status !== "done" && !seen.has(task.id) && isDueOnDay(task.dueDate, viewedDayDate),
    );
    return [...chunked, ...dueOnly];
  }, [effectiveTimetableDay, tasks, isTodayView, viewedDayDate]);

  // The semester's last instructional day (the calendar's LID). After it the
  // timetable is over: FATs run and no regular classes are held (owner: "how
  // will there be sem classes after FAT, don't show any").
  const semesterLastDay = useMemo(() => lastInstructionalDay((calendarData as any)?.calendars), [calendarData]);
  const isAfterTeaching = useCallback(
    (d?: Date | null) => {
      if (!semesterLastDay || !d) return false;
      const end = new Date(semesterLastDay);
      end.setHours(23, 59, 59, 999);
      return d.getTime() > end.getTime();
    },
    [semesterLastDay],
  );
  const classesOver = isAfterTeaching(viewedDayDate);

  // Which weekday's timetable each day of this week really follows, or why it
  // has no classes. "Your day" and the week grid used to read the plain weekly
  // timetable, and listed classes on holidays and exam days.
  const thisWeekPlan = useMemo(() => {
    const plan: WeekPlan = {};
    for (const day of thisWeek) {
      const exam = (day.hasExam || day.isExamDay) && !day.isLabFatDay;
      if (exam) plan[day.dayCode] = { follows: null, note: "Exam day" };
      else if (!day.hasClasses || isAfterTeaching(day.fullDate))
        plan[day.dayCode] = { follows: null, note: day.dayType === "holiday" ? "Holiday" : "No classes" };
      else plan[day.dayCode] = { follows: day.detectedDayOrder ?? day.dayCode };
    }
    return plan;
  }, [thisWeek, isAfterTeaching]);

  // Classes for the selected day (or day order override)
  const selectedDayClasses = useMemo(() => {
    if (classesOver || !selectedDayMeta?.hasClasses || (selectedDayMeta.isExamDay && !selectedDayMeta.isLabFatDay))
      return [];
    return timetableMap[effectiveTimetableDay] || [];
  }, [timetableMap, effectiveTimetableDay, classesOver, selectedDayMeta]);

  // The day's Lab FAT papers (calendar mark + schedule join).
  const selectedDayLabFat: LabFatPaper[] = selectedDayMeta?.labFatPapers ?? [];

  /**
   * The slot list with lab FAT taken over in place: a lab class whose slot or
   * course matches a paper becomes that paper's exam slot, in the class's own
   * position and with its time. Papers with no matching row (attendance not
   * synced, exam outside class hours) still get their slot, appended in
   * exam-time order, so a Lab FAT never renders as an ordinary class hour.
   */
  const dayRows = useMemo(() => {
    type DayRow = { kind: "class"; cls: any; index: number } | { kind: "labFat"; paper: LabFatPaper; time?: string };
    const rows: DayRow[] = [];
    const remaining = [...selectedDayLabFat];

    selectedDayClasses.forEach((cls: any, index: number) => {
      const classTokens = labSlotTokens(cls.slotName);
      const isLabClass = classTokens.length > 0;
      const paperIdx = isLabClass
        ? remaining.findIndex(
            (p) => p.labTokens.some((t) => classTokens.includes(t)) || p.courseCode === cls.courseCode,
          )
        : -1;
      if (paperIdx !== -1) {
        const [paper] = remaining.splice(paperIdx, 1);
        rows.push({ kind: "labFat", paper, time: cls.time });
      } else {
        rows.push({ kind: "class", cls, index });
      }
    });

    remaining
      .slice()
      .sort((a, b) =>
        String(a.examTime ?? a.reportingTime ?? "").localeCompare(String(b.examTime ?? b.reportingTime ?? "")),
      )
      .forEach((paper) => rows.push({ kind: "labFat", paper }));

    return rows;
  }, [selectedDayClasses, selectedDayLabFat]);

  // Selected course object for desktop course side view pane (active when a class is clicked)
  const selectedCourseObj = useMemo(() => {
    if (!selectedCourseCode || !attendanceList || !Array.isArray(attendanceList)) {
      return null;
    }

    const clean = selectedCourseCode
      .replace(/\([LPT]\)$/i, "")
      .trim()
      .toUpperCase();

    return (
      attendanceList.find((c: any) => {
        const cCode = String(c?.courseCode || "")
          .replace(/\([LPT]\)$/i, "")
          .trim()
          .toUpperCase();
        return cCode === clean;
      }) || null
    );
  }, [attendanceList, selectedCourseCode]);

  // Month & Year header for the calendar row
  const calendarWeekHeader = useMemo(() => {
    if (weekDays.length === 0) return "";
    const start = weekDays[0].fullDate;
    const end = weekDays[weekDays.length - 1].fullDate;
    if (start.getMonth() === end.getMonth()) {
      return start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }
    return `${start.toLocaleDateString("en-US", { month: "short" })} - ${end.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
  }, [weekDays]);

  // Time parser & duration calculator
  const parseClassTimeMinutes = (timeStr: string) => {
    if (!timeStr) return { startMinutes: 0, endMinutes: 0 };
    const [start, end] = timeStr.split("-").map((t) => t.trim());
    return {
      startMinutes: parseAttendanceTime(start),
      endMinutes: parseAttendanceTime(end),
    };
  };

  // Calculate live progress, state, and bunkable count for a given class card
  const getClassProgressAndBunk = (cls: any, currentTime: Date) => {
    const { startMinutes, endMinutes } = parseClassTimeMinutes(cls.time);
    const isToday = selectedDay === todayDayCode && weekOffset === 0;

    const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();

    let status: "live" | "upcoming" | "completed" | "other-day" = "other-day";
    let minutesUntilStart = 0;

    if (isToday) {
      if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
        status = "live";
      } else if (currentMinutes < startMinutes) {
        status = "upcoming";
        minutesUntilStart = startMinutes - currentMinutes;
      } else {
        status = "completed";
      }
    }

    // Bunk / Margin calculation
    const attended = Number(cls.attendedClasses) || 0;
    const total = Number(cls.totalClasses) || 0;
    const parsedPct = parseFloat(String(cls.attendancePercentage ?? ""));
    const currentPct = total > 0 ? (attended / total) * 100 : Number.isFinite(parsedPct) ? parsedPct : 0;
    const isLab = String(cls.slotName || "")
      .trim()
      .toUpperCase()
      .startsWith("L");
    const thresholdDec = targetAttendancePct / 100;

    let bunkStatus: "safe" | "warning" | "critical" = "safe";
    let bunkText = "";
    let bunkSubtext = "";

    if (total === 0) {
      bunkText = "No classes held yet";
      bunkStatus = "safe";
    } else if (currentPct < targetAttendancePct) {
      const needed = Math.ceil((thresholdDec * total - attended) / (1 - thresholdDec));
      const neededValue = isLab ? Math.ceil(needed / 2) : Math.max(1, needed);
      bunkStatus = "critical";
      bunkText = `Need ${neededValue} class${neededValue > 1 ? "es" : ""}`;
      bunkSubtext = `to reach ${targetAttendancePct}%`;
    } else {
      const canMiss = Math.floor(attended / thresholdDec - total);
      const canMissValue = isLab ? Math.floor(canMiss / 2) : canMiss;
      if (canMissValue <= 0 && isLab) {
        // A lab is two periods, so one skip counts as two absences. Say what
        // it does instead of a bare "No skips left" on a 100% lab (critique).
        const afterSkip = Math.floor((attended / (total + 2)) * 100);
        bunkStatus = "warning";
        bunkText = `Skip → ${afterSkip}%`;
        bunkSubtext = "Labs count double: one lab is two classes";
      } else if (canMissValue <= 0) {
        bunkStatus = "warning";
        bunkText = "No skips left";
        bunkSubtext = "On safety margin";
      } else {
        bunkStatus = "safe";
        bunkText = `Can skip ${canMissValue}`;
        bunkSubtext = `Safe margin above ${targetAttendancePct}%`;
      }
    }

    return {
      status,
      minutesUntilStart,
      attended,
      total,
      currentPct,
      bunkStatus,
      bunkText,
      bunkSubtext,
    };
  };

  // State checks for the active view
  // Calendar-marked or paper-derived: either signal alone marks the day.
  const isLabFatDay = Boolean(selectedDayMeta?.isLabFatDay) || selectedDayLabFat.length > 0;
  // A Lab FAT day is a working day — other classes still run, so the day keeps
  // its timetable and only the lab slot becomes the exam (see dayRows).
  const isExamDay = selectedDayMeta && selectedDayMeta.exams && selectedDayMeta.exams.length > 0 && !isLabFatDay;
  const isHolidayOrOff = selectedDayMeta && selectedDayMeta.holidayInfo && !isExamDay && !isLabFatDay;
  // Sessions still running: the slot list minus the labs that became exams.
  const stillOnCount = dayRows.filter((row) => row.kind === "class").length;

  // Today only: fold finished classes into one line, and say what is on now
  // or next under the date (critique #9/#10: at 4:45 pm the live class was
  // row 5, below the fold and under the bottom bar).
  const [showDone, setShowDone] = useState(false);
  const setPredictorStartCourse = useSetAtom(predictorStartCourseAtom);
  const [wideWeek, setWideWeek] = useState(true);
  // Rendered only on laptops (not just hidden), so phones never build it.
  const isWide = useMediaQuery("(min-width: 1024px)");
  useEffect(() => {
    try {
      setWideWeek(localStorage.getItem("home_wide_view") !== "day");
    } catch {}
  }, []);
  const setWideWeekPref = (on: boolean) => {
    setWideWeek(on);
    try {
      localStorage.setItem("home_wide_view", on ? "week" : "day");
    } catch {}
  };
  const rowStatuses: string[] = dayRows.map((row: any) =>
    row.kind === "class" ? getClassProgressAndBunk(row.cls, minuteNow).status : "other",
  );
  const doneCount = isTodayView ? rowStatuses.filter((st) => st === "completed").length : 0;
  const visibleRows = dayRows.filter(
    (_row: any, i: number) => showDone || !isTodayView || rowStatuses[i] !== "completed",
  );
  // Owner: a short "1h 10m free" line between classes with a real gap.
  const gapBefore = (index: number): React.ReactNode => {
    if (index === 0) return null;
    const timeOf = (row: any) => (row?.kind === "class" ? row.cls?.time : row?.time);
    const prev = timeOf(visibleRows[index - 1]);
    const cur = timeOf(visibleRows[index]);
    if (!prev || !cur) return null;
    const gap = getAttendanceTimeRange(cur).start - getAttendanceTimeRange(prev).end;
    if (!Number.isFinite(gap) || gap < 30) return null;
    const h = Math.floor(gap / 60);
    const m = gap % 60;
    const label = `${h ? `${h}h` : ""}${h && m ? " " : ""}${m ? `${m}m` : ""} free`;
    return (
      <div className="flex items-center gap-2 px-2 py-0.5" aria-label={label}>
        <span aria-hidden className="h-px flex-1 border-t border-dashed border-border-strong" />
        <span className="font-mono text-xs text-text-muted">{label}</span>
        <span aria-hidden className="h-px flex-1 border-t border-dashed border-border-strong" />
      </div>
    );
  };
  // The answer first (Home critique P2): today's live or next class as a card
  // above the stat tiles — course, time, room and how long until it starts.
  // ── Top shortcuts (owner: "add some important buttons to the top"). One
  // row under the greeting on every screen size; it replaces the four big
  // quick-action tiles that sat at the bottom of the page.
  const homeShortcuts = [
    { key: "timetable", label: "Timetable", Icon: CalendarDays, onClick: () => setShowTimetableModal(true) },
    {
      key: "exams",
      label: "Exams",
      Icon: PenLine,
      onClick: () => {
        setActiveTab("academics");
        setActiveSubTab("schedule");
      },
    },
    {
      key: "predictor",
      label: "Skip plan",
      Icon: Gauge,
      onClick: () => {
        setActiveTab("tools");
        setActiveToolsSubTab?.("attendance-predictor");
      },
    },
    { key: "rooms", label: "Free rooms", Icon: DoorOpen, onClick: handleOpenFreeClassrooms },
    {
      key: "od",
      label: "On-duty",
      Icon: BadgeCheck,
      onClick: () => {
        setActiveTab("od");
      },
    },
    { key: "faculty", label: "Faculty", Icon: UserSearch, onClick: () => handleOpenFacultySchedule() },
    {
      key: "marks",
      label: "Marks",
      Icon: BarChart3,
      onClick: () => {
        setActiveTab("academics");
        setActiveSubTab("courses-simplified");
      },
    },
    {
      key: "calendar",
      label: "Calendar",
      Icon: CalendarIcon,
      onClick: () => {
        setActiveTab("calendar");
      },
    },
    {
      key: "biometric",
      label: "Biometric log",
      Icon: Fingerprint,
      onClick: () => setShowBiometricLog(true),
    },
    {
      // The standalone /predictor route reads the same saved session as this shell.
      key: "grades",
      label: "Grade predictor",
      Icon: GraduationCap,
      onClick: () => window.location.assign(getAssetPath("/predictor/")),
    },
    {
      key: "mess",
      label: "Mess menu",
      Icon: Utensils,
      onClick: () => {
        setActiveTab("hostel");
        setHostelActiveSubTab?.("mess");
      },
    },
    {
      key: "tasks",
      label: "Tasks",
      Icon: ListTodo,
      onClick: () => {
        setActiveTab("tools");
        setActiveToolsSubTab?.("tasks");
      },
    },
    {
      key: "classmates",
      label: "Classmates",
      Icon: UsersRound,
      onClick: () => {
        try {
          setTypedStorageItem("friend_finder_source", "home");
        } catch {}
        setActiveTab("friend-finder");
      },
    },
  ];

  // ── "Your day" panel data (wide screens): today's class span and what is left.
  const todayFollows = thisWeekPlan[todayDayCode]?.follows;
  const todayClassList: any[] = (todayFollows && timetableMap[todayFollows]) || [];
  const daySummary = (() => {
    if (!todayClassList.length) return null;
    const first = String(todayClassList[0]?.time || "")
      .split("-")[0]
      ?.trim();
    const last = String(todayClassList[todayClassList.length - 1]?.time || "")
      .split("-")[1]
      ?.trim();
    const nowMin = minuteNow.getHours() * 60 + minuteNow.getMinutes();
    const left = todayClassList.filter((c) => parseClassTimeMinutes(c.time).endMinutes > nowMin).length;
    return { count: todayClassList.length, first, last, left };
  })();

  const nowNextCard = (() => {
    // On an exam day the timetable is suspended: no "class in 10 min" above
    // the exam card (teammate bug report).
    if (!isTodayView || isExamDay || classesOver) return null;
    const liveIdx = rowStatuses.indexOf("live");
    const nextIdx = rowStatuses.indexOf("upcoming");
    const pick = liveIdx !== -1 ? liveIdx : nextIdx;
    if (pick === -1) return null;
    const cls = (dayRows[pick] as any).cls;
    const [startRaw, endRaw] = String(cls.time || "")
      .split("-")
      .map((t: string) => t.trim());
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const live = liveIdx !== -1;
    const mins = live ? parseAttendanceTime(endRaw) - nowMin : parseAttendanceTime(startRaw) - nowMin;
    const rel =
      !Number.isFinite(mins) || mins < 0
        ? ""
        : live
          ? `${mins} min left`
          : mins < 60
            ? `in ${mins} min`
            : `in ${Math.floor(mins / 60)} h ${mins % 60 ? `${mins % 60} min` : ""}`.trim();
    const startMin = parseAttendanceTime(startRaw);
    const endMin = parseAttendanceTime(endRaw);
    return {
      live,
      title: String(cls.courseTitle || cls.courseCode || "Class"),
      time: startRaw && endRaw ? `${startRaw}–${endRaw}` : startRaw || "",
      room: cls.slotVenue ? String(cls.slotVenue) : "",
      detail: [startRaw && endRaw ? `${startRaw}–${endRaw}` : startRaw, cls.slotVenue].filter(Boolean).join(" · "),
      rel,
      // Class progress, only while it is on (real start/end times).
      progress:
        live && Number.isFinite(startMin) && Number.isFinite(endMin) && endMin > startMin
          ? Math.max(0, Math.min(100, ((nowMin - startMin) / (endMin - startMin)) * 100))
          : null,
    };
  })();

  const nowNextLine = (() => {
    if (!isTodayView) return null;
    const liveIdx = rowStatuses.indexOf("live");
    const nextIdx = rowStatuses.indexOf("upcoming");
    const pick = liveIdx !== -1 ? liveIdx : nextIdx;
    if (pick === -1) return doneCount > 0 ? "All classes done for today" : null;
    const cls = (dayRows[pick] as any).cls;
    const title = String(cls.courseTitle || cls.courseCode || "Class");
    const room = cls.slotVenue ? ` · ${cls.slotVenue}` : "";
    if (liveIdx !== -1) return `Now: ${title}${room}`;
    const start = String(cls.time || "")
      .split("-")[0]
      ?.trim();
    return `Next: ${title}${start ? ` at ${start}` : ""}${room}`;
  })();

  if (showBiometricLog) {
    return <BiometricLogSubpage onBack={() => setShowBiometricLog(false)} />;
  }

  return (
    <div className="w-full max-w-4xl lg:max-w-none mx-auto lg:mx-0 pt-3 sm:pt-5 md:pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col lg:flex-row items-start gap-6 xl:gap-8 w-full">
        {/* Left Column: Feed, Stats, Timetable, Shortcuts. Fills the page
            width (an 860px cap left a big empty right side; user). */}
        {/* Wide screens (xl): the page reads top to bottom on the left
            (greeting, now/next, stats, timetable) and a framed "Your day"
            panel runs down the right from the top, like a calendar app's side
            panel (owner: the first two-column try felt bolted on). Grid
            placement only, so the phone order is unchanged. */}
        <div className="w-full lg:flex-1 lg:min-w-0 space-y-6 text-left xl:grid xl:grid-rows-[auto_1fr] xl:content-start xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-x-8 xl:gap-y-6 xl:space-y-0 2xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4 xl:col-start-1 xl:row-start-1">
            {/* Pull down at the top to sync (touch screens). */}
            <PullToRefresh onRefresh={handleSyncClick} disabled={isOffline} />
            {/* ── TOP APP BAR: AVATAR / ICON ABOVE GREETING & CONTROLS ── */}
            <div className="flex flex-wrap items-start justify-between px-1">
              <div className="flex min-w-0 flex-1 flex-col items-start text-left">
                {/* Avatar or AmazeCC Icon Above */}
                <div className="mb-2" data-private={shouldDisplayProfilePhoto && profileImage ? "identity" : undefined}>
                  {shouldDisplayProfilePhoto && profileImage ? (
                    <img
                      loading="lazy"
                      src={profileImage}
                      alt=""
                      decoding="async"
                      className="h-11 w-11 rounded-[10px] border-2 border-border-ink object-cover shadow-brutal-sm"
                    />
                  ) : (
                    // Phones only: on tablet/desktop the sidebar already carries the logo.
                    <BrandLogo variant="mark" size="md" className="md:hidden" syncing={isSpinning} />
                  )}
                </div>

                {/* Multiline Greeting & Name Below */}
                {/* Handwritten greeting: a human touch above the bold name. */}
                <p className="font-hand text-[22px] font-bold text-primary leading-none mb-0.5">
                  <TimeBasedGreeting />,
                </p>
                <h1
                  data-private="identity"
                  className="font-title text-[30px] sm:text-[38px] font-extrabold text-text-heading tracking-tight leading-tight break-words max-w-full"
                >
                  {profileName}
                </h1>
              </div>

              {/* Action Controls */}
              <div className="flex items-center gap-2 pt-0.5">
                {/* Sync Button. From md up the sidebar has Sync and Search, so
                  these two hide there (Home critique: duplicated); offline
                  keeps Sync, it doubles as the offline indicator. */}
                <button
                  onClick={handleSyncClick}
                  className={`${ICON_BUTTON} gap-1.5 !px-2.5 font-mono text-xs font-semibold ${
                    isOffline ? "!bg-highlight !text-highlight-foreground px-3" : "md:hidden"
                  }`}
                  title={isOffline ? "You're offline — tap for details" : "Sync Data from VTOP"}
                  aria-label={isOffline ? "Offline — tap for details" : "Sync Data from VTOP"}
                  aria-describedby={!isDemoMode ? "home-sync-status-mobile" : undefined}
                >
                  {isOffline ? (
                    <>
                      <WifiOff className="w-4 h-4 shrink-0" />
                      <span>Offline</span>
                    </>
                  ) : (
                    <RefreshCcw className={`w-4 h-4 ${isSpinning ? "animate-spin" : ""}`} aria-hidden />
                  )}
                  {!isDemoMode ? <SyncTimestamp id="home-sync-status-mobile" /> : null}
                </button>

                {/* Spotlight Search */}
                <button
                  onClick={onOpenCommandPalette}
                  className={`${ICON_BUTTON} md:hidden`}
                  title="Search"
                  aria-label="Search"
                >
                  <Search className="w-4 h-4" />
                </button>

                {/* Wide screens: the space beside the greeting gets the two
                    things used most (owner: "add here something"). */}
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-3 text-sm text-text-muted shadow-brutal-sm brutal-press md:inline-flex lg:min-w-[240px]"
                  aria-label="Search"
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="flex-1 text-left">Search anything</span>
                  <kbd className="rounded-[6px] border-2 border-border-ink bg-surface-secondary px-1.5 font-mono text-xs font-bold text-text-heading">
                    {shortcutHint}
                  </kbd>
                </button>
                {!isOffline ? (
                  <button
                    type="button"
                    onClick={handleSyncClick}
                    aria-label="Sync"
                    aria-describedby={!isDemoMode ? "home-sync-status-desktop" : undefined}
                    className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-brutal-sm brutal-press md:inline-flex"
                  >
                    <RefreshCcw className={`h-4 w-4 ${isSpinning ? "animate-spin" : ""}`} aria-hidden />
                    Sync
                    {!isDemoMode ? <SyncTimestamp id="home-sync-status-desktop" /> : null}
                  </button>
                ) : null}

                {/* Bug Report Top-Right Button */}
                <button
                  onClick={() => {
                    setFeedbackCategory("bug");
                    setIsFeedbackOpen(true);
                  }}
                  className={ICON_BUTTON}
                  title="Report a Bug / Glitch"
                  aria-label="Report a Bug / Glitch"
                >
                  <Bug className="w-4 h-4" aria-hidden />
                </button>
              </div>
              {/* Semester selector stays below the greeting on phones. */}
              <div className="mt-1 flex w-full flex-wrap items-center gap-x-2 gap-y-0">
                <div className="md:hidden" role="group" aria-label="Semester">
                  <OptionPicker
                    value={settings?.currSemesterID || config.semesterIDs[config.semesterIDs.length - 2]}
                    onChange={(val) => void handleReloadRequest(val)}
                    options={[...config.semesterIDs].reverse().map((semId: string) => ({
                      value: semId,
                      label: formatSemesterName(semId),
                    }))}
                    searchable={false}
                    className="w-auto [&>button:first-child]:min-h-11 [&>button:first-child]:gap-1 [&>button:first-child]:rounded-[8px] [&>button:first-child]:border [&>button:first-child]:border-border-muted [&>button:first-child]:px-2 [&>button:first-child]:bg-transparent [&>button:first-child]:shadow-none [&>button:first-child_span]:font-label [&>button:first-child_span]:text-xs [&>button:first-child_span]:font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Small dismissible notice: switch to the current semester, or add
              to the home screen (one at a time; snoozed for days). */}
            {!isDemoMode ? (
              <HomeNudge
                semesterIds={config.semesterIDs}
                viewingSemesterId={settings?.currSemesterID ?? null}
                onSwitchSemester={(id) => void handleReloadRequest(id)}
              />
            ) : null}

            {examWeekInfo ? (
              <ExamWeekCard
                week={examWeekInfo}
                plannable={studyDrafts.length}
                onAddTasks={() => {
                  let next = tasks;
                  for (const draft of studyDrafts) next = createTask(draft);
                  setTasks(next);
                }}
                onOpenTasks={openTasks}
                onMarksNeeded={(code) => {
                  setPredictorStartCourse(code);
                  setActiveTab("tools");
                  setActiveToolsSubTab?.("marks-predictor");
                }}
                onOpenSchedule={() => {
                  setActiveTab("academics");
                  setActiveSubTab("schedule");
                }}
              />
            ) : null}
            {nowNextCard ? (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("calendar");
                  }}
                  aria-label={`${nowNextCard.live ? "Now" : "Next"}: ${nowNextCard.title}, ${nowNextCard.rel}, ${nowNextCard.detail}. Open the calendar`}
                  className="relative flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border-2 border-border-ink bg-mint px-4 py-3 text-left text-obsidian shadow-brutal-sm brutal-press cursor-pointer"
                >
                  <span className="min-w-0 flex-1">
                    {/* The countdown is the loud part: an ochre stamp. */}
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-[0.08em]">
                        {nowNextCard.live ? "Now" : "Next"}
                      </span>
                      {nowNextCard.rel ? (
                        <span className="rounded-[6px] border-2 border-obsidian bg-highlight px-1.5 font-mono text-xs font-bold uppercase leading-tight text-obsidian tabular-nums">
                          {nowNextCard.rel}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block line-clamp-2 font-sans text-lg font-bold leading-tight">
                      {courseDisplayName(nowNextCard.title)}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {nowNextCard.time.replace("-", "–")}
                      </span>
                      {nowNextCard.room ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {nowNextCard.room}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
                  {nowNextCard.progress !== null ? (
                    <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-obsidian/15">
                      <span className="block h-full bg-obsidian" style={{ width: `${nowNextCard.progress}%` }} />
                    </span>
                  ) : null}
                </button>
              </div>
            ) : null}
            {/* ── STATS: DYNAMIC MULTI-TILE & CAROUSEL GRID ── */}
            <div
              ref={statsContainerRef}
              className="grid gap-3 sm:gap-4 text-left"
              style={{
                gridTemplateColumns: `repeat(${statColumnCount}, minmax(0, 1fr))`,
              }}
            >
              {directTiles.map((tile) => (
                <div
                  key={tile.id}
                  {...clickable(tile.onClick)}
                  className={cn("min-w-0 h-full", tile.onClick && "cursor-pointer")}
                >
                  <StatTile
                    label={tile.label}
                    // Shorter than the old 144px ring card (team review:
                    // classes should show without scrolling).
                    height="h-full"
                    meterStyle="bar"
                    wrapSub
                    // The hide goes on the number only; on the card it scribbled
                    // over the whole tile.
                    value={tile.blur ? <span className={tile.blur}>{tile.value}</span> : tile.value}
                    sub={tile.sub}
                    badge={tile.id === "attendance" ? undefined : tile.badge}
                    tone={tile.tone}
                    variant={tile.id === "attendance" ? "highlight" : "default"}
                    meter={
                      tile.id === "attendance" && overallAttendance.total > 0
                        ? { value: overallAttendance.percentage, target: targetAttendancePct }
                        : undefined
                    }
                    privacyCategory={tile.privacyCategory}
                    className={cn(
                      (tile.id === "attendance" || tile.id === "alerts") && "!p-3 sm:!p-3.5 !shadow-brutal-sm",
                      tile.onClick && "brutal-press group",
                    )}
                  />
                </div>
              ))}

              {overflowSlides.length > 0 && <HomeInsightCarousel slides={overflowSlides} />}
            </div>
          </div>

          {/* ── TIMETABLE & INTEGRATED ACADEMIC CALENDAR SECTION ── */}
          {/* Laptops: the whole week at a glance (owner), with a Day/Week
              switch; phones keep the week strip and day list. */}
          {wideWeek && isWide ? (
            <div className="space-y-3 text-left xl:col-start-1 xl:row-start-2">
              <div className="flex items-end justify-between gap-2 px-1">
                <h2 className="font-display text-xl font-bold uppercase leading-none text-text-heading">This week</h2>
                <div className="flex items-center gap-2">
                  <div className="hidden lg:block">
                    <SegmentedControl
                      options={[
                        { value: "day", label: "Day" },
                        { value: "week", label: "Week" },
                      ]}
                      value={wideWeek ? "week" : "day"}
                      onChange={(v) => setWideWeekPref(v === "week")}
                    />
                  </div>
                </div>
              </div>
              <WeekView attendance={attendanceList ?? []} plan={thisWeekPlan} />
            </div>
          ) : null}
          <div className={`space-y-4 text-left xl:col-start-1 xl:row-start-2 ${wideWeek && isWide ? "hidden" : ""}`}>
            {/* Calendar Header: Week Navigation (left) & Display Controls (right)

            `gap-2` and `flex-wrap` are load-bearing on this row, not polish. It
            has two children at opposite ends of the width, and the left one
            grows and shrinks with the state: a month range, two chevrons, and
            the Today chip whenever you are off today — which is exactly the
            state the exam-schedule viewport below is showing. With no gap and
            no wrap, the left group ran its last child straight into the
            Compact/Detailed control, and on a 360px phone both were still
            "half visible" rather than one of them obviously having won.

            `min-w-0` on the left, plus `truncate` on the date, is what lets the
            month range shorten ("Nov - Dec 2025" → "…") instead of shoving the
            filter off the edge. The filter itself is `shrink-0` because its
            segments are `whitespace-nowrap`: squeezed, they would overflow their
            own pill rather than shorten, so refusing to shrink is the honest
            answer and `ml-auto` keeps it right-aligned when it wraps to a line
            of its own. */}
            {/* Fits one line at 390px even with the Today chip (user: the view
                toggle wrapped onto a line of its own): no date range on
                phones, a smaller heading. It may still wrap as a last resort. */}
            {/* Month and week on the left, Today + arrows on the right (user:
                the header was "weird and too small for screen"). */}
            <div className="flex flex-wrap items-end justify-between gap-2 px-1">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold uppercase leading-none text-text-heading truncate">
                  {calendarWeekHeader}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Week navigation arrows. The strip itself is swipeable too; these
                stay because a chevron is the one affordance that works with a
                keyboard and a screen reader without a gesture. */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* One joined control: previous | next, brand edge. */}
                  <div className="order-2 inline-flex h-9 items-stretch rounded-[10px] border-2 border-border-ink bg-surface shadow-brutal-sm">
                    <button
                      onClick={() => goToWeek(weekOffset - 1, -1)}
                      className="relative inline-flex w-9 items-center justify-center text-text-primary first:rounded-l-[8px] last:rounded-r-[8px] hover:bg-surface-secondary transition-colors cursor-pointer after:absolute after:-inset-1 after:content-['']"
                      title="Previous Week"
                      aria-label="Previous Week"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden />
                    </button>
                    <span className="w-0.5 bg-border-ink" aria-hidden />
                    <button
                      onClick={() => goToWeek(weekOffset + 1, 1)}
                      className="relative inline-flex w-9 items-center justify-center text-text-primary first:rounded-l-[8px] last:rounded-r-[8px] hover:bg-surface-secondary transition-colors cursor-pointer after:absolute after:-inset-1 after:content-['']"
                      title="Next Week"
                      aria-label="Next Week"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                  {/* "Today" — the way back, from wherever the selection is.

                  This started life as a "This Week" chip that only appeared
                  when the week had been paged away from, and it already did
                  the whole job: reset the week *and* select today. What it got
                  wrong was showing up. Gating it on `weekOffset !== 0` alone
                  meant that picking a different day on the current week — by
                  far the more common way to wander off today — hid the only
                  control that undid it, and the page then offered no way home
                  at all. So the condition is "you are not on today", and the
                  two things this page used to offer separately are one chip.

                  It is named after the day rather than the week because that is
                  what the user is going back to. The week comes along because
                  there is no version of this that is only half a reset: a bare
                  `setSelectedDay(today)` while a browsed week is showing would
                  select *this* week's Tuesday on a week that has no Tuesday on
                  it, and the highlight would land on nothing. */}
                  {(weekOffset !== 0 || selectedDay !== todayDayCode) && (
                    <button
                      onClick={() => {
                        // Direction from wherever the user currently is, so the
                        // reset slides the same way a swipe from that week would.
                        if (weekOffset !== 0) goToWeek(0, 0 < weekOffset ? 1 : -1);
                        setSelectedDay(todayDayCode);
                      }}
                      className="relative order-1 inline-flex h-9 items-center font-mono text-xs font-bold uppercase tracking-[0.06em] px-3 rounded-[10px] bg-secondary text-secondary-foreground border-2 border-border-ink shadow-brutal-sm brutal-press cursor-pointer after:absolute after:-inset-1 after:content-['']"
                      title="Back to today"
                    >
                      Today
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* ── INTEGRATED CALENDAR WEEK ROW ──
            Seven compact day cards with the day, date, and class/status label
            visible together. Everyday teaching dates stay on the card surface;
            the shared Calendar palette is reserved for shortened days,
            non-instructional days, holidays, and exams.

            Each date uses the matching Calendar fill, edge, and number color,
            so both views explain the same day in the same way.

            `data-prevent-swipe` is load-bearing. `Dashboard` decides a
            horizontal drag means "change tab" by looking at the element the
            touch *ended* on, and a drag that starts on a circle and ends on the
            padding between two circles would otherwise flip the dashboard out
            from under the strip. Circles are exempt already (they are buttons);
            this container covers the rest. */}
            <div
              data-prevent-swipe="true"
              role="group"
              aria-label="Week"
              {...weekSwipe.handlers}
              className={cn("w-full", weekSwipe.className)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={weekOffset}
                  initial={{ opacity: 0, x: weekSlideDir * 28 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: weekSlideDir * -28 }}
                  transition={{ duration: 0.2 }}
                  // Tracks are equal so the gaps stay even, but each circle is
                  // capped: 7 x 46px already fills a 390px phone, and on a desktop
                  // this is a 900px column where a stretched circle would be a
                  // swimming pool. `justify-self` parks the capped circle in the
                  // middle of its track.
                  className="grid grid-cols-7 gap-1 md:gap-2"
                >
                  {weekDays.map((item) => {
                    const isSelected = selectedDay === item.dayCode;
                    const count =
                      item.hasClasses && (!item.isExamDay || item.isLabFatDay) && !isAfterTeaching(item.fullDate)
                        ? timetableMap[item.detectedDayOrder || item.dayCode]?.length || 0
                        : 0;
                    // A day read from the usual week is an ordinary day, not "not listed".
                    const title = weekStripTitle(item.estimated ? { ...item, dayType: undefined } : item, count);
                    const labFatNote = item.isLabFatDay ? " · Lab FAT" : "";
                    const examDay = item.hasExam && !item.isLabFatDay;
                    const holiday = item.dayType === "holiday";
                    // "Off" = nothing to attend: holiday, non-instructional, or
                    // simply no classes. Drawn quietly (dashed, no fill).
                    const off = !examDay && count === 0;

                    // Weekly selector (user brief: prominent dates, small day
                    // labels, dots instead of "5 cls", a muted teal selected
                    // state, quiet off-days, a subtle today mark, no clipping).
                    return (
                      <button
                        key={item.dayCode}
                        type="button"
                        onClick={() => setSelectedDay(item.dayCode)}
                        title={`${title}${labFatNote}`}
                        aria-label={`${title}${labFatNote}${weekStripExamNote(item.exams.length)}${item.estimated ? ", from your usual timetable" : ""}`}
                        aria-pressed={isSelected}
                        aria-current={item.isToday ? "date" : undefined}
                        className={cn(
                          "relative flex w-full max-w-[56px] md:max-w-none min-w-0 h-[64px] md:h-[72px] justify-self-center cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border-2 px-0.5",
                          "transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none",
                          isSelected
                            ? "border-border-ink bg-teal text-cream shadow-brutal-sm dark:bg-secondary dark:text-obsidian"
                            : examDay
                              ? "border-border-ink bg-danger-surface text-danger-foreground hover:-translate-y-0.5"
                              : holiday
                                ? "border-dashed border-border-muted bg-success-surface text-success-foreground hover:border-border-ink"
                                : off
                                  ? "border-dashed border-border-muted bg-transparent text-text-muted hover:border-border-ink"
                                  : "border-border-muted bg-surface text-text-primary hover:-translate-y-0.5 hover:border-border-ink",
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-xs font-semibold uppercase leading-none tracking-[0.08em]",
                            isSelected ? "text-sage dark:text-obsidian/70" : "opacity-80",
                          )}
                        >
                          {item.dayCode}
                        </span>
                        <span className="font-display text-[22px] sm:text-2xl md:text-[28px] font-bold leading-none tabular-nums">
                          {item.dayNumber}
                        </span>
                        {/* No per-class dots (feedback: too much info). Only days
                            that differ get a word: Exam, Half. Off days are dashed. */}
                        {examDay ? (
                          <span
                            aria-hidden
                            className="rounded-[3px] bg-coral px-0.5 font-mono text-xs font-bold uppercase leading-none text-obsidian"
                          >
                            Exam
                          </span>
                        ) : item.dayType === "semiholiday" && !holiday ? (
                          // Off days need no word: the dashed outline says it (owner).
                          <span aria-hidden className="font-mono text-xs font-semibold uppercase leading-none">
                            Half
                          </span>
                        ) : null}
                        {/* Today: a small ochre bar along the top edge. */}
                        {item.isToday ? (
                          <span
                            aria-hidden
                            className="absolute left-1/2 top-[-2px] h-1 w-6 -translate-x-1/2 rounded-b-[3px] bg-highlight"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </m.div>
              </AnimatePresence>
            </div>

            {weekDays.some((d) => d.estimated) ? (
              <p className="flex items-start gap-1.5 px-1 font-mono text-xs leading-snug text-text-muted">
                <span
                  aria-hidden
                  className="mt-0.5 inline-block h-3 w-3 shrink-0 rounded-[3px] border-2 border-dashed border-border-ink"
                />
                {weekDays.every((d) => d.estimated)
                  ? "The academic calendar doesn't cover this week yet, so these are your usual classes."
                  : "Some days aren't in the academic calendar yet, so they show your usual classes."}
              </p>
            ) : null}

            {/* Selected day: one heading and one mono line (user: the old
                row, two mismatched buttons and a separate "Following the THU
                timetable (Applied) / CALENDAR AUTO" banner, was clumsy on a
                phone). A reordered day is a chip in the same line. */}
            <div className="flex items-end justify-between gap-3 px-1 pt-1">
              <div className="min-w-0">
                {selectedDayMeta ? (
                  <h3 className="font-display text-xl font-bold uppercase leading-none text-text-heading">
                    {selectedDayMeta.fullDate.toLocaleDateString("en-GB", { weekday: "long" })}
                    <span className="ml-2 font-mono text-xs font-semibold normal-case text-text-muted">
                      {selectedDayMeta.fullDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </h3>
                ) : null}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-text-secondary">
                  <span>
                    {isLabFatDay ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-bold text-danger-foreground">
                          Lab FAT{selectedDayLabFat.length > 1 ? ` ×${selectedDayLabFat.length}` : ""}
                        </span>
                        {stillOnCount > 0
                          ? `· ${stillOnCount} ${stillOnCount === 1 ? "session" : "sessions"} still on`
                          : null}
                      </span>
                    ) : isExamDay ? (
                      `${selectedDayMeta.exams.length} ${selectedDayMeta.exams.length === 1 ? "exam" : "exams"} scheduled`
                    ) : selectedDayMeta?.beforeSemester && semesterFirstDay ? (
                      `Semester starts ${semesterFirstDay.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
                    ) : classesOver ? (
                      "Classes have ended"
                    ) : isHolidayOrOff ? (
                      "Holiday · no classes"
                    ) : selectedDayMeta?.dayType === "other" ? (
                      "Not in the academic calendar"
                    ) : (
                      ((nowNextCard ? null : nowNextLine) ??
                      (selectedDayClasses.length === 0
                        ? "No classes"
                        : `${selectedDayClasses.length} ${selectedDayClasses.length === 1 ? "class" : "classes"}`))
                    )}
                  </span>
                  {selectedDayMeta?.orderInfo && !isExamDay && !isHolidayOrOff ? (
                    <span
                      title={`${selectedDayMeta.orderInfo}, from the academic calendar`}
                      className="inline-flex items-center rounded-[6px] border-2 border-border-ink bg-secondary px-1.5 font-mono text-xs font-bold uppercase tracking-[0.04em] text-secondary-foreground"
                    >
                      {selectedDayMeta.detectedDayOrder} timetable
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden lg:block">
                  <SegmentedControl
                    options={[
                      { value: "day", label: "Day" },
                      { value: "week", label: "Week" },
                    ]}
                    value={wideWeek ? "week" : "day"}
                    onChange={(v) => setWideWeekPref(v === "week")}
                  />
                </div>
                {/* The full week (export to calendar / share as image live
                    there), and the month calendar: one matched pair. */}
                <button
                  type="button"
                  onClick={() => setShowTimetableModal(true)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-surface px-2.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-primary shadow-brutal-sm brutal-press"
                >
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  Full week
                </button>
              </div>
            </div>

            {/* ── VIEWPORT STATE 1: EXAM SCHEDULE DAY ── */}
            {isExamDay ? (
              <div className="space-y-3">
                {selectedDayMeta.exams.map((ex: any, idx: number) => (
                  <div
                    key={`${ex.courseCode}-${ex.classId || idx}`}
                    className="brutal-card brutal-card-hero p-4 sm:p-5 text-left space-y-4 mr-1.5 mb-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-[6px] border-2 px-1.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-[0.06em] ${TONE_BADGE.red}`}
                      >
                        {ex.examCategory || "Exam"}
                      </span>
                      {ex.examSession && (
                        <span
                          className={`rounded-[6px] border-2 px-1.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-[0.06em] ${TONE_BADGE.zinc}`}
                        >
                          Session {ex.examSession}
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight text-text-heading">
                        {ex.courseTitle || "Course examination"}
                      </h2>
                      <p className="mt-1 font-mono text-xs text-text-muted">
                        {[ex.courseCode, ex.slot ? `Slot ${ex.slot}` : null].filter(Boolean).join(" // ")}
                      </p>
                    </div>

                    <dl className="grid grid-cols-2 gap-2">
                      {[
                        ["Time", ex.examTime || "Morning session"],
                        ["Report by", ex.reportingTime],
                        ["Venue", ex.venue || "Hall to be assigned"],
                        [
                          "Seat",
                          ex.seatNo ? `No. ${ex.seatNo}${ex.seatLocation ? ` (${ex.seatLocation})` : ""}` : null,
                        ],
                      ]
                        .filter(([, v]) => v)
                        .map(([label, value]) => (
                          <div
                            key={label as string}
                            className="rounded-[10px] border-2 border-border-ink bg-surface-secondary p-2.5"
                          >
                            <dt className="font-label text-xs font-semibold text-text-muted">{label}</dt>
                            <dd className="mt-0.5 text-sm font-bold text-text-heading">{value}</dd>
                          </div>
                        ))}
                    </dl>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-sm text-text-muted">No regular classes on exam day.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("academics");
                          setActiveSubTab("schedule");
                        }}
                        className="inline-flex min-h-11 items-center rounded-[10px] border-2 border-border-ink bg-text-primary px-4 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-background shadow-brutal-sm brutal-press cursor-pointer"
                      >
                        Hall details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : classesOver ? (
              <EmptyPanel
                tone="emerald"
                icon={<CheckCircle2 className="w-7 h-7" />}
                title="Classes have ended"
                description={`The last teaching day was ${semesterLastDay?.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}. Exams are on the exam schedule.`}
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("academics");
                      setActiveSubTab("schedule");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground cursor-pointer"
                  >
                    <PenLine className="h-3.5 w-3.5" aria-hidden /> Exam schedule
                  </button>
                }
              />
            ) : isHolidayOrOff ? (
              /* ── VIEWPORT STATE 2: HOLIDAY / NON-INSTRUCTIONAL DAY (SPACIOUS & MINIMAL) ── */
              <EmptyPanel
                tone="amber"
                icon={<Sun className="w-7 h-7" />}
                title="No classes today"
                description={`${selectedDayMeta.holidayInfo} • Non-instructional day as per the official Academic Calendar.`}
                action={
                  <div className="pt-1">
                    <button
                      onClick={() => {
                        setActiveTab("calendar");
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary-foreground bg-secondary border-2 border-border-ink px-4 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      <CalendarIcon className="w-3.5 h-3.5" /> View Academic Calendar
                    </button>
                  </div>
                }
              />
            ) : dayRows.length === 0 ? (
              /* ── VIEWPORT STATE 3: FREE DAY (NO CLASSES SCHEDULED) ──
                 One row, not a tall card (critique 2026-11-22: it repeated
                 "No classes" and pushed Mess and quick actions down). It
                 points at the next teaching day this week instead. */
              (() => {
                const from = weekDays.findIndex((d) => d.dayCode === selectedDay);
                const next = weekDays
                  .slice(from + 1)
                  .map((d) => ({
                    d,
                    n:
                      d.hasClasses && (!d.isExamDay || d.isLabFatDay) && !isAfterTeaching(d.fullDate)
                        ? timetableMap[d.detectedDayOrder || d.dayCode]?.length || 0
                        : 0,
                  }))
                  .find((x) => x.n > 0);
                const dayName = next ? next.d.dayCode.charAt(0) + next.d.dayCode.slice(1).toLowerCase() : "";
                return (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[14px] card-surface border-2 border-border-ink px-4 py-3">
                    <p className="min-w-0 text-sm text-text-primary text-pretty">
                      <span className="font-semibold text-text-heading">Free day.</span>{" "}
                      {next ? (
                        <button
                          type="button"
                          onClick={() => setSelectedDay(next.d.dayCode)}
                          className="underline decoration-2 underline-offset-2 cursor-pointer"
                        >
                          {dayName}: {next.n} {next.n === 1 ? "class" : "classes"}
                        </button>
                      ) : (
                        "No more classes this week."
                      )}
                    </p>
                    <button
                      onClick={() => {
                        // Free Classrooms lives in Tools, opened there directly.
                        setActiveTab("tools");
                        setActiveToolsSubTab?.("free-class");
                      }}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-secondary-foreground bg-secondary border-2 border-border-ink px-3 py-1.5 rounded-[10px] cursor-pointer"
                    >
                      Free classrooms <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()
            ) : (
              /* ── VIEWPORT STATE 4: REGULAR TIMETABLE CLASSES ── */
              <div className="space-y-2">
                {doneCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowDone((v) => !v)}
                    aria-expanded={showDone}
                    className="flex min-h-11 w-full items-center justify-between rounded-[10px] border border-border-muted bg-surface px-3 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                      {doneCount} {doneCount === 1 ? "class" : "classes"} done
                    </span>
                    <span className="inline-flex items-center gap-1 text-text-primary">
                      {showDone ? "Hide" : "Show"}
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 transition-transform motion-reduce:transition-none",
                          showDone && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </span>
                  </button>
                ) : null}
                {visibleRows.map((row: any, index: number) => (
                  <Fragment key={`dayrow-${index}`}>
                    {gapBefore(index)}
                    {((): React.ReactNode => {
                      // A lab slot taken over by its Lab FAT paper renders as the
                      // collapsed exam slot, in the class's own place in the list.
                      if (row.kind === "labFat") {
                        return (
                          <LabFatExamSlot
                            key={`labfat-${row.paper.courseCode}-${row.paper.slot}`}
                            paper={row.paper}
                            time={row.time}
                            onHallDetails={() => {
                              setActiveTab("academics");
                              setActiveSubTab("schedule");
                            }}
                          />
                        );
                      }
                      const cls = row.cls;
                      const {
                        status,
                        minutesUntilStart,
                        attended,
                        total,
                        currentPct,
                        bunkStatus,
                        bunkText,
                        bunkSubtext,
                      } = getClassProgressAndBunk(cls, minuteNow);

                      const isLive = status === "live";
                      const isCompleted = status === "completed";
                      const isUpcoming = status === "upcoming";

                      const [startTimeStr, endTimeStr] = String(cls.time || "")
                        .split("-")
                        .map((t) => t.trim());
                      const clsTimeRange =
                        startTimeStr && endTimeStr
                          ? {
                              start: parseAttendanceTime(startTimeStr),
                              end: parseAttendanceTime(endTimeStr),
                            }
                          : undefined;
                      const taskSummary = classTaskSummary(tasks, cls, effectiveTimetableDay, clsTimeRange, {
                        dayDate: viewedDayDate,
                        // "…today" labels + the red tint are reserved for the real
                        // current date; browsing another weekday stays generic.
                        literalToday: isTodayView,
                      });
                      const showTaskBadgeInline = settings?.tasksInlineOnHome !== false || taskSummary.total > 0;
                      // Red is reserved for a test sitting in today's session; every
                      // other linked-task state gets the softer amber treatment.
                      const taskBorderClass =
                        taskSummary.today.tests > 0 && taskSummary.today.sessionTotal > 0
                          ? "ring-2 ring-inset ring-coral"
                          : taskSummary.total > 0
                            ? "ring-2 ring-inset ring-ochre"
                            : "";

                      const isSelectedCourse = Boolean(
                        selectedCourseObj?.courseCode &&
                        cls.courseCode &&
                        String(cls.courseCode)
                          .replace(/\([LPT]\)$/i, "")
                          .trim()
                          .toUpperCase() ===
                          String(selectedCourseObj.courseCode)
                            .replace(/\([LPT]\)$/i, "")
                            .trim()
                            .toUpperCase(),
                      );

                      if (pillStyle === "compact") {
                        /* ── OPTION A: COMPACT CARD (phones) ──
                       Title first, allowed two lines (titles were cut to
                       "Fundamentals of Artificial Intelligenc..."); one mono line
                       for time, room and slot; one status line; the percentage
                       on the right. The faculty name moves to the course page on
                       phones (it was always truncated). User: "clumsy and weird
                       for mobile". */
                        return (
                          <div
                            key={`${cls.courseCode}-${cls.slotName}-${index}`}
                            {...clickable(() => handleCourseClick(cls.courseCode))}
                            className={cn(
                              "relative overflow-hidden rounded-[12px] border-2 border-border-ink text-left cursor-pointer brutal-press",
                              taskBorderClass,
                              isSelectedCourse && "lg:outline-2 lg:outline-offset-2 lg:outline-border-ink",
                              isLive
                                ? "bg-surface shadow-brutal-md"
                                : isCompleted
                                  ? "bg-surface-secondary opacity-75 hover:opacity-100"
                                  : "card-surface shadow-brutal-sm",
                            )}
                          >
                            {/* Course colour: a thin stripe on the left edge (user: a colour per
                            course, "kinda subtle"). Same colour for the course everywhere. */}
                            <span
                              aria-hidden
                              className="absolute inset-y-0 left-0 z-20 w-1.5 border-r-2 border-border-ink"
                              style={{ backgroundColor: courseAccent(cls.courseCode) }}
                            />

                            <div className="relative z-10 flex items-start justify-between gap-3 py-3 pl-5 pr-3">
                              <div className={TEXT_BLOCK}>
                                <div className="flex items-start gap-2 min-w-0">
                                  <h3
                                    className="min-w-0 line-clamp-2 break-words font-sans text-[15px] font-bold leading-snug text-text-heading"
                                    title={cls.courseTitle}
                                    aria-label={cls.courseTitle}
                                  >
                                    {courseDisplayName(cls.courseTitle)}
                                  </h3>
                                  {isLive && <LiveClassBadge time={cls.time} />}
                                  {isCompleted && (
                                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold uppercase text-text-muted">
                                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Done
                                    </span>
                                  )}
                                </div>

                                <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-text-muted">
                                  <span className="inline-flex items-center gap-1 font-semibold text-text-primary tabular-nums">
                                    <Clock className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden />
                                    {String(cls.time).replace("-", "–")}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                    {cls.slotVenue || "Room TBA"}
                                  </span>
                                  {cls.slotName ? (
                                    <span className="inline-flex items-center gap-1">
                                      <DoorOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                      {cls.slotName}
                                    </span>
                                  ) : null}
                                  {cls.faculty ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const erp = getFacultyErp(cls);
                                        handleOpenFacultySchedule(erp || cls.faculty);
                                      }}
                                      className="hidden sm:inline-flex max-w-[160px] items-center gap-1 truncate font-semibold hover:text-primary cursor-pointer"
                                      title="View faculty timetable schedule"
                                    >
                                      <UserSearch className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                      {facultyTitleCase(cls.faculty)}
                                    </button>
                                  ) : null}
                                </p>

                                <div className="mt-1.5 flex min-w-0 items-center gap-x-2 gap-y-0.5 flex-wrap text-xs">
                                  <span
                                    data-private="attendance"
                                    className={`inline-flex items-center gap-1 font-semibold ${
                                      bunkStatus === "safe"
                                        ? "text-success-foreground"
                                        : bunkStatus === "warning"
                                          ? "text-warning-foreground"
                                          : "text-danger-foreground"
                                    }`}
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                                    <span title={bunkSubtext || undefined}>{bunkText}</span>
                                    {bunkSubtext ? <span className="sr-only">: {bunkSubtext}</span> : null}
                                  </span>
                                  {showTaskBadgeInline && taskSummary.total > 0 ? (
                                    <>
                                      <span className="text-text-muted" aria-hidden>
                                        ·
                                      </span>
                                      <TaskBadge
                                        quiet
                                        summary={taskSummary}
                                        onClick={() => {
                                          setActiveTab("tools");
                                          setActiveToolsSubTab?.("tasks");
                                        }}
                                      />
                                    </>
                                  ) : null}
                                </div>
                              </div>

                              {/* A registered course has no attendance yet, so it shows no figure. */}
                              {!cls.registeredOnly && (
                                <div className="flex shrink-0 flex-col items-end pl-1">
                                  <span
                                    data-private="attendance"
                                    className={`font-display text-xl font-bold leading-none tabular-nums ${
                                      currentPct >= targetAttendancePct + 5
                                        ? "text-success-foreground"
                                        : currentPct >= targetAttendancePct
                                          ? "text-warning-foreground"
                                          : "text-danger-foreground"
                                    }`}
                                  >
                                    {currentPct.toFixed(0)}%
                                  </span>
                                  <span
                                    data-private="attendance"
                                    className="mt-1 font-mono text-xs font-semibold text-text-muted tabular-nums"
                                  >
                                    {attended}/{total}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Progress line for the class on now */}
                            {isLive && <LiveClassProgress time={cls.time} variant="compact-bar" />}
                          </div>
                        );
                      }

                      /* ── OPTION B: DETAILED SPACIOUS PILL (EXPANDED CARD VIEW) ── */
                      return (
                        <div
                          key={`${cls.courseCode}-${cls.slotName}-${index}`}
                          {...clickable(() => handleCourseClick(cls.courseCode))}
                          className={`relative overflow-hidden rounded-[14px] transition-all duration-300 motion-reduce:transition-none cursor-pointer text-left border ${taskBorderClass} ${
                            isSelectedCourse ? "lg:ring-2 lg:ring-border-ink border-border-ink shadow-sm" : ""
                          } ${
                            isLive
                              ? "bg-surface border-border-ink dark:border-border-ink shadow-md "
                              : isCompleted
                                ? "bg-surface-secondary border-border-ink opacity-75 hover:opacity-100"
                                : "card-surface border-border-ink shadow-xs hover:border-border-ink "
                          } active:scale-[0.99]`}
                        >
                          {/* Dynamic Progress Fill Bar */}
                          {isLive && <LiveClassProgress time={cls.time} variant="detailed-background" />}

                          {/* Main Pill Content */}
                          <div className="relative p-5 z-10 flex flex-col justify-between gap-3">
                            {/* Top Row: Slot & Status Badges */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded-xl bg-secondary text-secondary-foreground border-2 border-border-ink">
                                  {cls.slotName}
                                </span>

                                {isLive && <LiveClassBadge time={cls.time} detailed />}

                                {isUpcoming && selectedDay === todayDayCode && weekOffset === 0 && (
                                  <span className="text-xs font-bold text-text-muted bg-surface-secondary px-2 py-0.5 rounded-lg">
                                    {minutesUntilStart <= 60 ? `In ${minutesUntilStart} mins` : `Upcoming`}
                                  </span>
                                )}

                                {isCompleted && (
                                  <span className="text-xs font-bold text-text-muted bg-surface-secondary px-2 py-0.5 rounded-lg flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3 text-text-muted" /> Done
                                  </span>
                                )}
                              </div>

                              {/* Course Attendance % Badge (none for a registered-only course) */}
                              {!cls.registeredOnly && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span data-private="attendance" className="text-xs font-bold text-text-muted">
                                    {attended}/{total}
                                  </span>
                                  <span
                                    data-private="attendance"
                                    className={`text-xs font-bold px-2 py-0.5 rounded-lg font-outfit ${
                                      currentPct >= targetAttendancePct + 5
                                        ? "bg-success-surface text-success-foreground"
                                        : currentPct >= targetAttendancePct
                                          ? "bg-warning-surface text-warning-foreground"
                                          : "bg-danger-surface text-danger-foreground"
                                    }`}
                                  >
                                    {currentPct.toFixed(0)}%
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Middle Row: Title & Course Meta */}
                            <div>
                              <h3
                                className="font-bold text-base text-text-heading leading-snug font-outfit"
                                title={cls.courseTitle}
                                aria-label={cls.courseTitle}
                              >
                                {courseDisplayName(cls.courseTitle)}
                              </h3>
                              <p className="text-xs text-text-muted font-semibold mt-1 flex items-center gap-2 flex-wrap">
                                <span>{cls.courseCode}</span>
                                <span>•</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const erp = getFacultyErp(cls);
                                    handleOpenFacultySchedule(erp || cls.faculty);
                                  }}
                                  className="inline-flex items-center gap-1.5 font-bold text-text-muted hover:text-primary transition-colors cursor-pointer group/fac"
                                  title="View faculty timetable schedule"
                                >
                                  <span className="truncate group-hover/fac:underline underline-offset-2">
                                    {facultyDisplayName(cls.faculty) || "Faculty assigned"}
                                  </span>
                                </button>
                              </p>
                            </div>

                            {/* Bottom Row: Time, Venue & Bunkable Subtext */}
                            <div className="pt-2 border-t border-border-ink flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              {/* Time & Venue */}
                              <div className="flex items-center gap-3.5 text-xs text-text-muted font-medium">
                                <span className="flex items-center gap-1.5 shrink-0 font-bold">
                                  <Clock className="w-3.5 h-3.5 text-primary" />
                                  {cls.time}
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <MapPin className="w-3.5 h-3.5 text-text-muted" />
                                  <span className="font-bold text-text-primary">
                                    {cls.slotVenue || "Room Assigned"}
                                  </span>
                                </span>
                              </div>

                              {/* Bunkable Classes Subtext Indicator */}
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-[6px] border-2 px-2 py-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] ${
                                    TONE_BADGE[
                                      bunkStatus === "safe" ? "emerald" : bunkStatus === "warning" ? "amber" : "red"
                                    ]
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden />
                                  <span title={bunkSubtext || undefined}>{bunkText}</span>
                                  {bunkSubtext ? <span className="sr-only">: {bunkSubtext}</span> : null}
                                </span>

                                {showTaskBadgeInline && taskSummary.total > 0 && (
                                  <TaskBadge
                                    summary={taskSummary}
                                    onClick={() => {
                                      setActiveTab("tools");
                                      setActiveToolsSubTab?.("tasks");
                                    }}
                                  />
                                )}
                              </div>
                            </div>

                            {/* Progress Bar for Ongoing Class */}
                            {isLive && <LiveClassProgress time={cls.time} variant="detailed-bar" />}
                          </div>
                        </div>
                      );
                    })()}
                  </Fragment>
                ))}
              </div>
            )}
            {/* Phones: pins after the timetable (team feedback: students want
                their first classes visible on open; the pins come after). */}
            <div className="xl:hidden">
              <HomeShortcuts all={homeShortcuts} />
            </div>
          </div>

          <section
            aria-label="Your day"
            className="space-y-4 text-left xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:sticky xl:top-6 xl:self-start xl:rounded-[18px] xl:border-2 xl:border-border-ink xl:bg-surface-secondary xl:p-5 xl:shadow-brutal-sm"
          >
            {/* Wide screens: a course opened from the timetable shows here, in
                the panel, instead of as a third column (owner screenshot). */}
            {selectedCourseObj ? (
              <div className="hidden space-y-3 xl:block">
                <button
                  type="button"
                  onClick={() => setSelectedCourseCode(null)}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-surface px-3 text-sm font-semibold text-text-heading shadow-brutal-sm brutal-press"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  Your day
                </button>
                <DesktopCourseDetail
                  course={selectedCourseObj}
                  isDayscholarWithBus={settings?.isDayscholarWithBus || false}
                  decimalValues={settings?.decimalValues || false}
                  dayCardsMap={timetableMap}
                  results={analyzedCalendarResults}
                  onViewFullPage={() => {
                    if (!selectedCourseObj?.courseCode) return;
                    const cleanCode = String(selectedCourseObj.courseCode)
                      .replace(/\([LPT]\)$/i, "")
                      .trim();
                    try {
                      setTypedStorageItem("course_dashboard_target", cleanCode);
                      setTypedStorageItem("course_dashboard_tab", "overview");
                    } catch {}
                    setActiveTab("academics");
                    setActiveSubTab("course-dashboard");
                  }}
                  className="w-full text-left"
                />
              </div>
            ) : null}

            <div className={`space-y-4 ${selectedCourseObj ? "xl:hidden" : ""}`}>
              {/* Panel heading, wide screens only (phones read it as part of the page). */}
              <div className="hidden xl:block">
                <p className="font-hand text-xl font-bold leading-none text-primary">
                  {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}
                </p>
                <h2 className="mt-1 font-title text-2xl font-extrabold text-text-heading">Your day</h2>
              </div>

              {/* Today at a glance (wide screens; phones see the timetable right above). */}
              <div className="hidden grid-cols-3 gap-2 xl:grid">
                {[
                  ["Classes", daySummary ? String(daySummary.count) : "0"],
                  ["Left today", daySummary ? String(daySummary.left) : "0"],
                  ["Ends", daySummary?.last || "Free"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-[12px] border-2 border-border-ink bg-surface px-3 py-2">
                    <p className="font-label text-xs font-semibold text-text-muted">{k}</p>
                    <p className="font-display text-lg font-bold leading-tight text-text-heading">{v}</p>
                  </div>
                ))}
              </div>

              {/* Next exam with where to sit. */}
              {nextUpcomingExam ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("academics");
                    setActiveSubTab("schedule");
                  }}
                  className="hidden w-full cursor-pointer items-center gap-3 rounded-[12px] border-2 border-border-ink bg-surface p-3 text-left shadow-brutal-sm brutal-press xl:flex"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${TONE_ICON_TILE.red}`}
                  >
                    <PenLine className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-label text-xs font-semibold text-text-muted">
                      Next exam · {nextUpcomingExam.examType}
                    </span>
                    <span className="block truncate font-title text-base font-extrabold leading-tight text-text-heading">
                      {nextUpcomingExam.raw.courseTitle || nextUpcomingExam.raw.courseCode}
                    </span>
                    <span className="block truncate text-xs text-text-muted">
                      {[
                        String(nextUpcomingExam.raw.examDate || "").replace(
                          /^0?(\d{1,2})-([A-Za-z]{3})-\d{4}$/,
                          "$1 $2",
                        ),
                        nextUpcomingExam.raw.venue && nextUpcomingExam.raw.venue !== "-"
                          ? nextUpcomingExam.raw.venue
                          : null,
                        nextUpcomingExam.raw.seatNo ? `Seat ${nextUpcomingExam.raw.seatNo}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
                </button>
              ) : null}
              {/* ── TODAY'S TASKS SECTION (WHEN TASKSINLINEONHOME IS FALSE) ── */}
              {settings?.tasksInlineOnHome === false && todayTasks.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      <h3 className="text-sm font-bold text-text-heading font-outfit">
                        Today&apos;s Tasks &amp; Schedule
                      </h3>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-[6px] bg-surface-secondary text-text-muted">
                        {todayTasks.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("tools");
                        setActiveToolsSubTab?.("tasks");
                      }}
                      className="text-xs font-bold text-primary hover:underline cursor-pointer"
                    >
                      View All Tasks
                    </button>
                  </div>

                  <ListShell>
                    {todayTasks.map((t) => (
                      <div
                        key={t.id}
                        {...clickable(() => {
                          setActiveTab("tools");
                          setActiveToolsSubTab?.("tasks");
                        })}
                        className="p-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-hover cursor-pointer transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`text-xs font-bold uppercase px-1.5 py-0.2 rounded border ${
                                (KIND_CONFIG[t.kind] || KIND_CONFIG.homework).badgeClass
                              }`}
                            >
                              {(KIND_CONFIG[t.kind] || KIND_CONFIG.homework).label}
                            </span>
                            {t.courseCode && <span className="text-xs font-bold text-text-muted">{t.courseCode}</span>}
                          </div>
                          <h4 className="text-xs font-bold text-text-heading truncate font-outfit">{t.title}</h4>
                        </div>
                        <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />
                      </div>
                    ))}
                  </ListShell>
                </div>
              )}

              {/* Install offer, phones only (it lived only in Settings, where
                few found it). Hides itself once installed or dismissed. */}
              {!isDemoMode && (
                <div className="md:hidden">
                  <PwaInstallCard />
                </div>
              )}

              {/* ── QUICK ACTIONS ──
                One uniform grid instead of five full-width buttons in five
                colours (the main source of clutter on the old home). Bug
                reports already have a button in the header. */}
              {/* Hostellers only (user): the next meal, one tap to the menu. */}
              {(hostelData as any)?.hostelInfo?.isHosteller && settings?.residentialStatus !== "dayscholar" ? (
                <MessToday
                  hostelInfo={(hostelData as any).hostelInfo}
                  onOpen={() => {
                    setActiveTab("hostel");
                    setHostelActiveSubTab?.("mess");
                  }}
                />
              ) : null}

              {/* Wide screens keep the same compact shortcuts in the side panel. */}
              <div className="hidden xl:block">
                <HomeShortcuts all={homeShortcuts} layout="panel" />
              </div>
            </div>
          </section>
        </div>

        {/* ── RIGHT COLUMN: DESKTOP COURSE SIDE VIEW PANE (SHOWN ON CLASS CLICK) ── */}
        {selectedCourseObj && (
          <aside className="hidden lg:block xl:hidden w-80 shrink-0 sticky top-6 self-start animate-in fade-in duration-200">
            <div className="relative">
              <button
                type="button"
                onClick={() => setSelectedCourseCode(null)}
                className="absolute top-4 right-4 z-20 p-1.5 rounded-xl bg-surface-secondary hover:bg-surface-tertiary text-text-muted hover:text-text-heading transition-colors cursor-pointer"
                title="Close side view"
                aria-label="Close side view"
              >
                <X className="w-4 h-4" />
              </button>
              <DesktopCourseDetail
                course={selectedCourseObj}
                isDayscholarWithBus={settings?.isDayscholarWithBus || false}
                decimalValues={settings?.decimalValues || false}
                dayCardsMap={timetableMap}
                results={analyzedCalendarResults}
                onViewFullPage={() => {
                  if (!selectedCourseObj?.courseCode) return;
                  const cleanCode = String(selectedCourseObj.courseCode)
                    .replace(/\([LPT]\)$/i, "")
                    .trim();
                  try {
                    setTypedStorageItem("course_dashboard_target", cleanCode);
                    setTypedStorageItem("course_dashboard_tab", "overview");
                  } catch {}
                  setActiveTab("academics");
                  setActiveSubTab("course-dashboard");
                }}
                className="w-full bg-surface border-2 border-border-ink rounded-2xl p-5 shadow-xs text-left"
              />
            </div>
          </aside>
        )}
      </div>

      {/* Full Timetable Sheet */}
      <AnimatePresence>
        {showTimetableModal && (
          <BottomSheet
            onClose={() => setShowTimetableModal(false)}
            overlayId="home-timetable"
            maxWidth="max-w-5xl"
            showClose={false}
          >
            <div className="flex flex-col min-h-0">
              {/* Owner (2026-12-20): the old slot matrix showed every empty
                  slot code and ran off the side; this is a week view. The
                  sheet's own X is off so close sits next to the title. */}
              <div className="flex items-start justify-between gap-3 px-4 pt-1 sm:px-5">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Timetable
                  </p>
                  <h2 className="font-title text-2xl font-bold text-text-heading">This week</h2>
                </div>
                <IconButton onClick={() => setShowTimetableModal(false)} title="Close timetable">
                  <X className="w-4 h-4" />
                </IconButton>
              </div>
              <div className="grid grid-cols-2 gap-2 px-4 pt-3 sm:flex sm:px-5">
                <button
                  type="button"
                  onClick={() => setExportSheet("calendar")}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-2 font-mono text-xs font-bold uppercase tracking-[0.04em] sm:px-3 sm:tracking-[0.06em] text-text-primary brutal-press"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden />
                  Add to calendar
                </button>
                <button
                  type="button"
                  onClick={() => setExportSheet("image")}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-2 font-mono text-xs font-bold uppercase tracking-[0.04em] sm:px-3 sm:tracking-[0.06em] text-text-primary brutal-press"
                >
                  <Share2 className="h-4 w-4" aria-hidden />
                  Share image
                </button>
              </div>
              <div className="p-4 sm:p-5">
                <WeekView attendance={attendanceList ?? []} />
              </div>
            </div>
          </BottomSheet>
        )}
      </AnimatePresence>
      {exportSheet === "calendar" ? (
        <CalendarExportSheet
          timetable={timetableMap}
          days={semesterDays}
          exams={
            examSchedule && typeof examSchedule === "object" && !Array.isArray(examSchedule)
              ? (examSchedule as Record<string, ExamPaper[]>)
              : null
          }
          until={lastInstructionalDay(calendarData?.calendars)}
          onClose={() => setExportSheet(null)}
        />
      ) : exportSheet === "image" ? (
        <ShareImageSheet
          timetable={timetableMap}
          subtitle={settings?.currSemesterID ? formatSemesterName(settings.currSemesterID) : undefined}
          dayCode={effectiveTimetableDay}
          onClose={() => setExportSheet(null)}
        />
      ) : null}
    </div>
  );
}
