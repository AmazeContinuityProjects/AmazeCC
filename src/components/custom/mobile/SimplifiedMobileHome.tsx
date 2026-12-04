"use client";

import { totalCreditsEarned } from "@/lib/credits";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { buildTimetableIcs, isAndroid, lastInstructionalDay, saveIcs } from "@/lib/ics";
import CalendarExportNote from "../shared/CalendarExportNote";
import { drawTimetablePng, shareTimetablePng } from "@/lib/timetableImage";
import HomeShortcuts from "./HomeShortcuts";
import PullToRefresh from "../shared/PullToRefresh";
import MessToday from "./MessToday";
import HomeNudge from "./HomeNudge";
import config from "../../../../config.json";
import { LAST_SYNC_EVENT, readLastSyncAt } from "@/lib/sync-engine/sync-session";
import { useAppBadge } from "@/lib/useAppBadge";
import { courseAccent } from "@/lib/courseColors";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Clock,
  MapPin,
  Sparkles,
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
  Fingerprint,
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
} from "lucide-react";

import { AnimatePresence, m } from "framer-motion";
import {
  buildAttendanceDayCardsMap,
  AttendanceDay,
  ATTENDANCE_DAYS,
  parseAttendanceTime,
} from "@/lib/attendanceTimetable";
import { summariseAttendance } from "@/lib/attendanceSummary";
import { shouldShowGpa, shouldShowProfilePhoto } from "@/lib/settingsVisibility";
import { analyzeAllCalendars } from "@/lib/analyzeCalendar";
import { buildExamRows, classifyExamState } from "@/lib/examSchedule";
import { dateKey } from "@/lib/calendarDay";
import { isLabFatMarked, labFatPapersByDate, labSlotTokens, type LabFatPaper } from "@/lib/labFatWeek";
import { cn } from "@amazecontinuityprojects/amazeui";
import { ICON_BUTTON, TONE_BADGE, TONE_ICON_TILE } from "@/lib/uiTokens";
import { facultyDisplayName, facultyTitleCase, greetingName, shortCourseName } from "@/lib/displayNames";
import { privacyCategories, type PrivacyCategory } from "@/lib/privacyMode";
import BrandLogo from "../shared/BrandLogo";
import TimetableGrid from "../attendance/TimetableGrid";
import DesktopCourseDetail from "../attendance/DesktopCourseDetail";
import BiometricLogSubpage from "./BiometricLogSubpage";
import BottomSheet from "../shared/BottomSheet";
import { useSyncTrigger } from "../shared/useSyncTrigger";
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
} from "../shared/primitives";
import { useAtom, useSetAtom, useAtomValue } from "jotai";
import PwaInstallCard from "@/components/custom/shared/PwaInstallCard";
import {
  demoModeAtom,
  isFeedbackModalOpenAtom,
  feedbackModalCategoryAtom,
  unifiedIdentityAtom,
  unifiedAcademicsAtom,
} from "@/store";
import { tasksAtom } from "@/store/dataAtoms";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import type { NormalizedCourse, UnifiedUserIdentity } from "@/types";
import { classTaskSummary, tasksForDay, isDueOnDay } from "@/lib/taskMatch";
import {
  SELECTED_RING,
  TODAY_INK,
  TODAY_RING,
  WEEK_STRIP_TINT,
  weekStripExamNote,
  weekStripFlavour,
  weekStripTitle,
} from "@/lib/weekStrip";
import TaskBadge from "../tasks/TaskBadge";
import { KIND_CONFIG } from "../tasks/TaskCard";
import { parseCachedCourses, type FreeRoomCourse } from "@/lib/freeClassrooms";
import { loadCourseCatalog } from "@/lib/courseCatalog";
import { facultyGroupKey } from "../exams/FFCS/logic/facultyGroups";
import { getSelectedFinalSemesterId, mapToFinalSemesterId } from "@/lib/ffcsReports";
import { useDayKey, useNow, useNowHour, useNowMinute } from "@/lib/useNow";
import { clickable } from "@/lib/a11y";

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

// Helper to extract day order override from academic calendar text
function extractDayOrderOverride(eventText: string): AttendanceDay | null {
  const norm = String(eventText || "").toLowerCase();
  if (norm.includes("mon") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "MON";
  if (norm.includes("tue") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "TUE";
  if (norm.includes("wed") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "WED";
  if (norm.includes("thu") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "THU";
  if (norm.includes("fri") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "FRI";
  if (norm.includes("sat") && (norm.includes("order") || norm.includes("timetable") || norm.includes("table")))
    return "SAT";
  return null;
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
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-red-500 text-white shadow-xs shrink-0">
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
            transition={{ duration: 0.22, ease: "easeInOut" }}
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
              <button
                type="button"
                onClick={onHallDetails}
                className="self-center justify-self-end text-xs font-bold text-white bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-xl transition-all shadow-xs cursor-pointer"
              >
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

/** "Synced 12 min ago" under the name (critique #33). Hidden until the
 *  first successful sync is recorded. */
function LastSyncedLabel() {
  const now = useNow();
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const read = () => setAt(readLastSyncAt());
    read();
    window.addEventListener(LAST_SYNC_EVENT, read);
    return () => window.removeEventListener(LAST_SYNC_EVENT, read);
  }, []);
  if (!at) return null;
  const mins = Math.max(0, Math.floor((now.getTime() - at) / 60_000));
  const text =
    mins < 1
      ? "just now"
      : mins < 60
        ? `${mins} min ago`
        : mins < 60 * 24
          ? `${Math.floor(mins / 60)} h ago`
          : `${Math.floor(mins / (60 * 24))} d ago`;
  return <p className="font-mono text-xs text-text-muted">Synced {text}</p>;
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
        className="h-full rounded-full bg-mint transition-[width] duration-700 ease-linear"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  );
}

const HomeInsightCarousel = React.memo(function HomeInsightCarousel({ slides }: { slides: readonly InsightSlide[] }) {
  // A shortage leads the slides; it stays until swiped (critique
  // 2026-11-22: "am I short anywhere?" showed only a third of the time).
  const holdShortage = slides[0]?.id === "alerts";
  const carousel = useCarousel(slides.length, holdShortage ? 0 : 5000);
  return <InsightCarousel slides={slides} carousel={carousel} ariaLabel="Rotating insights" className="min-w-0" />;
});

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
  setActiveAttendanceSubTab,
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
  const [tasks] = useAtom(tasksAtom);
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

  const [reportCourses, setReportCourses] = useState<FreeRoomCourse[]>(() => {
    try {
      const cached =
        getTypedStorageItem(`ffcs_raw_courses_${activeSemesterId}` as any) || getTypedStorageItem("ffcs_raw_courses");
      return parseCachedCourses(cached as any);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let cancelled = false;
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
  const dayNames: AttendanceDay[] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const todayDayCode: AttendanceDay = dayNames[todayDayIndex];

  const [selectedDay, setSelectedDay] = useState<AttendanceDay>(todayDayCode);
  const [sharingImage, setSharingImage] = useState(false);
  const [icsNote, setIcsNote] = useState(false);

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
    return getTypedStorageItem("saturday_timetable_override") || "MON";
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

  // Every FAT paper is behind us: the semester is over (HomeNudge offers the next one).
  const allFatsDone = useMemo(() => {
    const fats = scheduleRows.filter((r) => /FAT/i.test(String(r.examType)));
    return fats.length > 0 && fats.every((r) => classifyExamState(r.date, r.endAt, minuteNow) === "past");
  }, [scheduleRows, minuteNow]);

  // Keep the schedule list stable while reclassifying the next exam once per minute.
  const nextUpcomingExam = useMemo(
    () => scheduleRows.find((row) => classifyExamState(row.date, row.endAt, minuteNow) !== "past") ?? null,
    [scheduleRows, minuteNow],
  );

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
      subline: string;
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
        subline: "VTOP Verified Grade",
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
      subline: "Degree Curriculum Earned",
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
        title: `Below ${targetAttendancePct}%`,
        headline: `${criticalCount} ${criticalCount === 1 ? "course" : "courses"}`,
        // Short enough for a 150px phone card (owner review: "Worst 58.0% ·
        // W..." was cut off): whole percent, and the name trimmed to fit.
        subline: worstCourse
          ? `Lowest ${Math.floor(worstCourse.pct)}% · ${shortCourseName(worstCourse.title, 10)}`
          : "Attend the next classes",
        badge: "Warning",
        badgeColor: "bg-danger-surface text-danger-foreground border-border-ink",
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
        subline: "Approved On-Duty Total",
        badge: "OD",
        onClick: () => {
          setActiveTab("attendance");
          setActiveAttendanceSubTab("od");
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
          setActiveTab("attendance");
          setActiveAttendanceSubTab("calendar");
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
    setActiveAttendanceSubTab,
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
        overallAttendance.percentage > 0
          ? `${overallAttendance.percentage.toFixed(settings?.decimalValues ? 1 : 0)}%`
          : "—",
      sub: (
        <span data-private="attendance">
          {overallAttendance.attended} of {overallAttendance.total} attended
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
        setActiveTab("attendance");
        setActiveAttendanceSubTab("predictor");
      },
    }),
    [overallAttendance, settings?.decimalValues, setActiveTab, setActiveAttendanceSubTab, targetAttendancePct],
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
    return buildAttendanceDayCardsMap(attendanceList, undefined, satOverride);
  }, [attendanceList, satOverride]);

  // Integrated Calendar week days with accurate month-matched event detection
  const weekDays = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + weekOffset * 7);

    const currentDayOfWeek = base.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const distanceToMonday = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;

    const monday = new Date(base);
    monday.setDate(base.getDate() + distanceToMonday);

    const todayDate = new Date();

    // Prepare calendar list
    let baseCals: any[] = [];
    if (calendarData) {
      if (Array.isArray(calendarData)) baseCals = calendarData;
      else if (calendarData.calendars && Array.isArray(calendarData.calendars)) baseCals = calendarData.calendars;
      else if (calendarData.days) baseCals = [calendarData];
    }

    const preferredCalType = String(settings?.calendarType || "General Semester").toLowerCase();
    let userCals = baseCals.filter((c: any) => {
      const name = String(c.calendarType || c.title || c.name || "").toLowerCase();
      return name.includes(preferredCalType) || name.includes("general") || name.includes("all");
    });
    if (userCals.length === 0) userCals = baseCals;

    const MONTH_NAME_MAP: Record<string, number> = {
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

    return ATTENDANCE_DAYS.map((code, index) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + index);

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

      // Check for academic calendar events with strict month and year matching
      let holidayInfo: string | null = null;
      let detectedDayOrder: AttendanceDay | null = null;
      let orderInfo: string | null = null;
      let isInstructional = false;
      let isLabFatDay = false;

      for (const cal of userCals) {
        if (!cal.days || !Array.isArray(cal.days)) continue;

        const rawMonth = String(cal.month || "").toLowerCase();
        const yearMatch = rawMonth.match(/\d{4}/);
        const calYear = yearMatch ? parseInt(yearMatch[0], 10) : Number(cal.year) || yearNum;

        let calMonth = -1;
        for (const [mName, mIdx] of Object.entries(MONTH_NAME_MAP)) {
          if (rawMonth.includes(mName)) {
            calMonth = mIdx;
            break;
          }
        }

        // Strictly verify both year and month
        if (calYear !== yearNum || (calMonth !== -1 && calMonth !== monthNum)) {
          continue;
        }

        const dayEntry = cal.days.find((cd: any) => Number(cd.date) === dayNum);
        if (!dayEntry) continue;

        let rawEvents: any[] = [];
        if (Array.isArray(dayEntry.events)) rawEvents = dayEntry.events;
        else if (typeof dayEntry.events === "string" && dayEntry.events.trim()) {
          rawEvents = [{ text: dayEntry.events.trim(), type: "event" }];
        }

        for (const ev of rawEvents) {
          const text = String(ev.text || ev.category || "").trim();
          const norm = text.toLowerCase();
          if (!norm) continue;

          // "(Working Day / LAB FAT)" marks the day; the schedule supplies the
          // paper. The two meet per-date in the return below.
          if (isLabFatMarked(text, ev.category)) isLabFatDay = true;

          const hasNoInstructional =
            norm.includes("no instructional") || norm.includes("non instructional") || norm.includes("noinstructional");

          const hasInstructionalWord =
            norm.includes("instructional day") ||
            norm.includes("instructional") ||
            norm.includes("working day") ||
            norm.includes("working");

          const hasHolidayWord =
            norm.includes("holiday") ||
            norm.includes("vacation") ||
            norm.includes("pooja") ||
            norm.includes("puja") ||
            norm.includes("diwali") ||
            norm.includes("pongal") ||
            norm.includes("eid") ||
            norm.includes("christmas") ||
            norm.includes("independence") ||
            norm.includes("republic");

          if (hasNoInstructional || (hasHolidayWord && !hasInstructionalWord)) {
            holidayInfo = text;
          } else if (hasInstructionalWord && !hasNoInstructional) {
            isInstructional = true;
          }

          const orderMatch = extractDayOrderOverride(text);
          if (orderMatch) {
            detectedDayOrder = orderMatch;
            orderInfo = text;
            isInstructional = true;
          }
        }
      }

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
        hasExam: matchingDayExams.length > 0,
        isInstructional,
        holidayInfo: isInstructional ? null : holidayInfo,
        detectedDayOrder,
        orderInfo,
        hasDeadline,
        isLabFatDay,
        labFatPapers: isLabFatDay ? (labFatByDate.get(dateKey(d)) ?? []) : [],
      };
    });
  }, [weekOffset, allExams, calendarData, settings?.calendarType, moodleData, labFatByDate]);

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

  // Classes for the selected day (or day order override)
  const selectedDayClasses = useMemo(() => {
    if (classesOver) return [];
    return timetableMap[effectiveTimetableDay] || [];
  }, [timetableMap, effectiveTimetableDay, classesOver]);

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
  const rowStatuses: string[] = dayRows.map((row: any) =>
    row.kind === "class" ? getClassProgressAndBunk(row.cls, minuteNow).status : "other",
  );
  const doneCount = isTodayView ? rowStatuses.filter((st) => st === "completed").length : 0;
  const visibleRows = dayRows.filter(
    (_row: any, i: number) => showDone || !isTodayView || rowStatuses[i] !== "completed",
  );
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
      label: "Skip predictor",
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
        setActiveTab("attendance");
        setActiveAttendanceSubTab("od");
      },
    },
    { key: "biometric", label: "Biometric", Icon: Fingerprint, onClick: () => setShowBiometricLog(true) },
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
        setActiveTab("attendance");
        setActiveAttendanceSubTab("calendar");
      },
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
  const todayClassList: any[] = timetableMap[todayDayCode] || [];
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
    return {
      live,
      title: String(cls.courseTitle || cls.courseCode || "Class"),
      detail: [startRaw && endRaw ? `${startRaw}–${endRaw}` : startRaw, cls.slotVenue].filter(Boolean).join(" · "),
      rel,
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
          <div className="space-y-6 xl:col-start-1 xl:row-start-1">
            {/* Pull down at the top to sync (touch screens). */}
            <PullToRefresh onRefresh={handleSyncClick} disabled={isOffline} />
            {/* ── TOP APP BAR: AVATAR / ICON ABOVE GREETING & CONTROLS ── */}
            <div className="flex items-start justify-between px-1">
              <div className="flex flex-col items-start min-w-0 text-left">
                {/* Avatar or AmazeCC Icon Above */}
                <div className="mb-3" data-private={shouldDisplayProfilePhoto && profileImage ? "identity" : undefined}>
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
                {/* Sync time and the semester switch share one line (owner:
                    compress the header). The switch is phones only; wide
                    screens have it in the sidebar. */}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {!isDemoMode ? <LastSyncedLabel /> : null}
                  <div className="md:hidden" role="group" aria-label="Semester">
                    <OptionPicker
                      value={settings?.currSemesterID || config.semesterIDs[config.semesterIDs.length - 2]}
                      onChange={(val) => void handleReloadRequest(val)}
                      options={config.semesterIDs.map((semId: string) => ({
                        value: semId,
                        label: formatSemesterName(semId),
                      }))}
                      searchable={false}
                      className="w-auto [&>button:first-child]:h-7 [&>button:first-child]:min-h-0 [&>button:first-child]:gap-1 [&>button:first-child]:rounded-full [&>button:first-child]:border [&>button:first-child]:px-2.5 [&>button:first-child]:bg-surface [&>button:first-child]:shadow-none [&>button:first-child_span]:text-xs [&>button:first-child_span]:font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex items-center gap-2 pt-0.5">
                {/* Sync Button. From md up the sidebar has Sync and Search, so
                  these two hide there (Home critique: duplicated); offline
                  keeps Sync, it doubles as the offline indicator. */}
                <button
                  onClick={handleSyncClick}
                  className={`${ICON_BUTTON} gap-1.5 font-mono text-xs font-semibold uppercase ${
                    isOffline ? "!bg-highlight !text-highlight-foreground px-3" : "md:hidden"
                  }`}
                  title={isOffline ? "You're offline — tap for details" : "Sync Data from VTOP"}
                  aria-label={isOffline ? "Offline — tap for details" : "Sync Data from VTOP"}
                >
                  {isOffline ? (
                    <>
                      <WifiOff className="w-4 h-4 shrink-0" />
                      <span>Offline</span>
                    </>
                  ) : (
                    <RefreshCcw className={`w-4 h-4 ${isSpinning ? "animate-spin" : ""}`} />
                  )}
                </button>

                {/* Spotlight Search */}
                <button
                  onClick={onOpenCommandPalette}
                  className={`${ICON_BUTTON} md:hidden`}
                  title="Search (Cmd+K)"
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
                    ⌘K
                  </kbd>
                </button>
                {!isOffline ? (
                  <button
                    type="button"
                    onClick={handleSyncClick}
                    className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-brutal-sm brutal-press md:inline-flex"
                  >
                    <RefreshCcw className={`h-4 w-4 ${isSpinning ? "animate-spin" : ""}`} aria-hidden />
                    Sync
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
            </div>

            {/* Small dismissible notice: switch to the current semester, or add
              to the home screen (one at a time; snoozed for days). */}
            {!isDemoMode ? (
              <HomeNudge
                currentSemesterId={config.semesterIDs[config.semesterIDs.length - 2] ?? null}
                viewingSemesterId={settings?.currSemesterID ?? null}
                onSwitchSemester={(id) => void handleReloadRequest(id)}
                examsDone={allFatsDone}
                nextSemesterId={config.semesterIDs[config.semesterIDs.length - 1] ?? null}
              />
            ) : null}

            {nowNextCard ? (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("attendance");
                  setActiveAttendanceSubTab("calendar");
                }}
                className={`flex w-full items-center gap-3 rounded-[14px] border-2 border-border-ink px-4 py-3 text-left shadow-brutal-sm brutal-press cursor-pointer ${
                  nowNextCard.live ? "bg-mint text-obsidian" : "bg-surface text-text-primary"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-mono text-xs font-bold uppercase tracking-[0.08em] ${nowNextCard.live ? "" : "text-text-muted"}`}
                  >
                    {nowNextCard.live ? "Now" : "Next"}
                    {nowNextCard.rel ? ` · ${nowNextCard.rel}` : ""}
                  </span>
                  <span className="mt-0.5 block truncate font-title text-lg font-extrabold leading-tight sm:text-xl">
                    {nowNextCard.title}
                  </span>
                  {nowNextCard.detail ? (
                    <span className={`block truncate text-sm ${nowNextCard.live ? "" : "text-text-muted"}`}>
                      {nowNextCard.detail}
                    </span>
                  ) : null}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
              </button>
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
                  className={cn("min-w-0", tile.onClick && "cursor-pointer")}
                >
                  <StatTile
                    label={tile.label}
                    // The hide goes on the number only; on the card it scribbled
                    // over the whole tile.
                    value={tile.blur ? <span className={tile.blur}>{tile.value}</span> : tile.value}
                    sub={tile.sub}
                    badge={tile.badge}
                    tone={tile.tone}
                    variant={tile.id === "attendance" ? "highlight" : "default"}
                    privacyCategory={tile.privacyCategory}
                    className={cn(tile.onClick && "brutal-press group")}
                  />
                </div>
              ))}

              {overflowSlides.length > 0 && <HomeInsightCarousel slides={overflowSlides} />}
            </div>
          </div>

          {/* ── TIMETABLE & INTEGRATED ACADEMIC CALENDAR SECTION ── */}
          <div className="space-y-4 text-left xl:col-start-1 xl:row-start-2">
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
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                {/* Month as a real heading, with the week's dates beside it
                    (user: "improve this"; it was a small icon + label). */}
                <div className="flex min-w-0 items-baseline gap-2">
                  <h2 className="font-display text-sm sm:text-lg font-bold uppercase leading-none text-text-heading truncate">
                    {calendarWeekHeader}
                  </h2>
                  {weekDays.length > 0 ? (
                    <span className="hidden sm:inline shrink-0 font-mono text-xs text-text-muted">
                      {weekDays[0].fullDate.getDate()}–{weekDays[weekDays.length - 1].fullDate.getDate()}{" "}
                      {weekDays[weekDays.length - 1].fullDate.toLocaleDateString("en-GB", { month: "short" })}
                    </span>
                  ) : null}
                </div>

                {/* Week navigation arrows. The strip itself is swipeable too; these
                stay because a chevron is the one affordance that works with a
                keyboard and a screen reader without a gesture. */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* One joined control: previous | next, brand edge. */}
                  <div className="inline-flex h-8 items-stretch overflow-hidden rounded-[8px] border-2 border-border-ink bg-surface shadow-brutal-sm">
                    <button
                      onClick={() => goToWeek(weekOffset - 1, -1)}
                      className="inline-flex w-8 items-center justify-center text-text-primary hover:bg-surface-secondary transition-colors cursor-pointer"
                      title="Previous Week"
                      aria-label="Previous Week"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden />
                    </button>
                    <span className="w-0.5 bg-border-ink" aria-hidden />
                    <button
                      onClick={() => goToWeek(weekOffset + 1, 1)}
                      className="inline-flex w-8 items-center justify-center text-text-primary hover:bg-surface-secondary transition-colors cursor-pointer"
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
                      className="inline-flex h-8 items-center font-mono text-xs font-bold uppercase tracking-[0.06em] px-2.5 rounded-[8px] bg-secondary text-secondary-foreground border-2 border-border-ink shadow-brutal-sm cursor-pointer"
                      title="Back to today"
                    >
                      Today
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {/* No deep link to the full academic calendar here any more. The
                strip is the home page's calendar now, and a second "open the
                calendar" button pointing at a month grid of the same data
                asked the user to choose between two views of one thing. The
                link survives on small screens, on the selected-day row below,
                where it is the only route to it. */}

                {/* Compact / Detailed lives in Settings now (owner). */}
              </div>
            </div>

            {/* ── INTEGRATED CALENDAR WEEK ROW ──
            Seven circles, one per day, each tinted by what kind of day it is.
            The day kind used to be a pill that spelled it out (`Exam` / `Off` /
            `3 cls`), which at this size was an eight-pixel smudge competing with
            the date for the same band. The words now live in the title and the
            sub-header below; the circle only says "there is something here".

            The circles sit straight on the page — the `rounded-2xl bg-surface-secondary`
            plate they used to be pinned to is gone, so every one of them draws
            its own fill and its own hairline (`WEEK_STRIP_TINT`). That is what
            the negative space is for: a row of discs with room around the
            numbers instead of five badges crammed against each other.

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
                  className="grid grid-cols-7 gap-1 sm:gap-2"
                >
                  {weekDays.map((item) => {
                    const isSelected = selectedDay === item.dayCode;
                    const count = isAfterTeaching(item.fullDate)
                      ? 0
                      : timetableMap[item.detectedDayOrder || item.dayCode]?.length || 0;
                    const flavour = weekStripFlavour(item);
                    const tint = WEEK_STRIP_TINT[flavour];
                    // Today keeps its green number only when nothing more
                    // important is going on that day. An exam outranks "it is
                    // Tuesday" for attention, and the emerald ring still marks it.
                    const ink = flavour === "teaching" && item.isToday && !isSelected ? TODAY_INK : tint.ink;
                    const title = weekStripTitle(item, count);
                    const labFatNote = item.isLabFatDay ? " · Lab FAT" : "";

                    return (
                      <button
                        key={item.dayCode}
                        type="button"
                        onClick={() => setSelectedDay(item.dayCode)}
                        title={`${title}${labFatNote}`}
                        aria-label={`${title}${labFatNote}${weekStripExamNote(item.exams.length)}`}
                        // A circle navigates, it does not toggle: `aria-current`
                        // is the honest annotation, and the selection ring is
                        // visual only.
                        aria-current={item.isToday ? "date" : undefined}
                        className={cn(
                          "w-full min-h-12 sm:min-h-[72px] rounded-[10px] border-2 flex flex-col items-center justify-center gap-1 py-1.5 transition-colors duration-150 cursor-pointer",
                          tint.fill,
                          tint.edge,
                          isSelected ? SELECTED_RING : item.isToday ? TODAY_RING : "hover:bg-surface-hover",
                        )}
                      >
                        <span className="font-label text-xs font-semibold leading-none text-text-muted">
                          {item.dayCode}
                        </span>
                        <span className={cn("text-base sm:text-xl font-bold font-display leading-none", ink)}>
                          {item.dayNumber}
                        </span>
                        {/* What the day holds; tablet and desktop only (no
                            room in a 48px phone card). */}
                        <span className="hidden sm:block font-mono text-xs leading-none text-text-muted">
                          {flavour === "exam"
                            ? "Exam"
                            : flavour === "holiday"
                              ? "Holiday"
                              : count > 0
                                ? `${count} ${count === 1 ? "class" : "classes"}`
                                : "Free"}
                        </span>
                      </button>
                    );
                  })}
                </m.div>
              </AnimatePresence>
            </div>

            {/* Selected Day Sub-Header */}
            <div className="flex items-center justify-between px-1 pt-1">
              {/* No date line: the selected card above already shows the day
                  and the header the month (user: the date showed twice). */}
              <div>
                <p className="text-sm font-semibold text-text-heading">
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
                  ) : classesOver ? (
                    "Classes have ended"
                  ) : isHolidayOrOff ? (
                    "Academic Holiday / Non-Instructional"
                  ) : (
                    ((nowNextCard ? null : nowNextLine) ??
                    (selectedDayClasses.length === 0
                      ? "No classes"
                      : `${selectedDayClasses.length} ${selectedDayClasses.length === 1 ? "class" : "classes"}`))
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* The full week (export to calendar / share as image live
                    there). Right beside today's classes, where people look
                    for it (owner: could not find it on the phone). */}
                <button
                  type="button"
                  onClick={() => setShowTimetableModal(true)}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-surface px-2.5 py-1 text-sm font-semibold text-text-heading shadow-brutal-sm brutal-press"
                >
                  <CalendarDays className="h-4 w-4 text-primary" aria-hidden />
                  Week
                </button>
                <button
                  onClick={() => {
                    setActiveTab("attendance");
                    setActiveAttendanceSubTab("calendar");
                  }}
                  className="sm:hidden inline-flex min-h-9 items-center font-mono text-xs font-semibold uppercase tracking-[0.06em] text-secondary-foreground bg-secondary border-2 border-border-ink px-2.5 py-1 rounded-[10px]"
                >
                  Calendar
                </button>
              </div>
            </div>

            {/* Day Order Override Banner (Auto-detected from Academic Calendar) */}
            {selectedDayMeta?.orderInfo && !isExamDay && !isHolidayOrOff && (
              <div className="p-3 rounded-2xl bg-secondary border-2 border-border-ink text-xs font-bold text-secondary-foreground flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary shrink-0" />
                  <span>{selectedDayMeta.orderInfo} (Applied)</span>
                </div>
                <span className="text-xs uppercase tracking-wider font-bold px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground">
                  Calendar Auto
                </span>
              </div>
            )}

            {/* ── VIEWPORT STATE 1: EXAM SCHEDULE DAY (STICKY & SPACIOUS) ── */}
            {isExamDay ? (
              <div className="sticky top-4 z-20 space-y-3.5 max-h-[80vh] overflow-y-auto pr-0.5">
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
                        setActiveTab("attendance");
                        setActiveAttendanceSubTab("calendar");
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
                  .map((d) => ({ d, n: timetableMap[d.detectedDayOrder || d.dayCode]?.length || 0 }))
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
                    className="flex min-h-11 w-full items-center justify-between rounded-[12px] border-2 border-dashed border-border-muted px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted hover:bg-surface-secondary cursor-pointer"
                  >
                    <span>
                      {doneCount} {doneCount === 1 ? "class" : "classes"} done
                    </span>
                    <span className="text-text-primary">{showDone ? "Hide" : "Show"}</span>
                  </button>
                ) : null}
                {visibleRows.map((row: any, index: number) => {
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
                  const { status, minutesUntilStart, attended, total, currentPct, bunkStatus, bunkText, bunkSubtext } =
                    getClassProgressAndBunk(cls, minuteNow);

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
                      ? "border-border-ink ring-1 ring-red-500/20"
                      : taskSummary.total > 0
                        ? "border-border-ink ring-1 ring-amber-500/20"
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
                    /* ── OPTION A: COMPACT 2-LINE PILL (HIGH DENSITY WITH PERCENTAGE ON RIGHT) ── */
                    return (
                      <div
                        key={`${cls.courseCode}-${cls.slotName}-${index}`}
                        {...clickable(() => handleCourseClick(cls.courseCode))}
                        className={`relative overflow-hidden rounded-2xl transition-all duration-200 cursor-pointer text-left border ${taskBorderClass} ${
                          isSelectedCourse ? "lg:ring-2 lg:ring-border-ink border-border-ink shadow-sm" : ""
                        } ${
                          isLive
                            ? "bg-surface border-border-ink dark:border-border-ink shadow-md "
                            : isCompleted
                              ? "bg-surface-secondary border-border-ink opacity-75 hover:opacity-100"
                              : "card-surface border-border-ink shadow-xs hover:border-border-ink "
                        } active:scale-[0.99]`}
                      >
                        {/* Live Progress Background Fill Bar */}
                        {isLive && <LiveClassProgress time={cls.time} variant="compact-background" />}
                        {/* Course colour: a thin stripe on the left edge (user: a colour per
                            course, "kinda subtle"). Same colour for the course everywhere. */}
                        <span
                          aria-hidden
                          className="absolute inset-y-0 left-0 z-20 w-1.5"
                          style={{ backgroundColor: courseAccent(cls.courseCode) }}
                        />

                        <div className="relative py-2.5 pl-4 pr-3 z-10 flex items-center justify-between gap-3">
                          {/* Left: 2 Lines of info */}
                          <div className="min-w-0 flex-1">
                            {/* Line 1: Slot + Title + Status */}
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="shrink-0 rounded-md border-2 border-border-ink bg-secondary px-1.5 py-px font-mono text-xs font-bold text-secondary-foreground">
                                {cls.slotName}
                              </span>
                              <h3
                                className="min-w-0 truncate font-sans font-bold text-sm text-text-heading leading-tight"
                                title={cls.courseTitle}
                              >
                                {cls.courseTitle}
                              </h3>
                              {isLive && <LiveClassBadge time={cls.time} />}
                              {isCompleted && (
                                <span className="text-xs font-bold text-text-muted bg-surface-secondary px-1.5 py-0.2 rounded shrink-0">
                                  Done
                                </span>
                              )}
                            </div>

                            {/* Line 2: Time • Venue • Bunkable count */}
                            <div className="flex items-center gap-x-1.5 gap-y-1 mt-1 text-xs text-text-muted flex-wrap">
                              <span className="flex items-center gap-1 font-semibold text-text-primary shrink-0">
                                <Clock className="w-3 h-3 text-primary" />
                                {cls.time}
                              </span>
                              <span className="text-text-muted">•</span>
                              <span className="flex items-center gap-1 shrink-0 font-medium text-text-muted">
                                <MapPin className="w-3 h-3 text-text-muted" />
                                {cls.slotVenue || "Room Assigned"}
                              </span>
                              {cls.faculty && (
                                <>
                                  <span className="text-text-muted">•</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const erp = getFacultyErp(cls);
                                      handleOpenFacultySchedule(erp || cls.faculty);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-text-muted hover:text-primary transition-colors cursor-pointer truncate max-w-[120px]"
                                    title="View faculty timetable schedule"
                                  >
                                    <span className="truncate">{facultyTitleCase(cls.faculty)}</span>
                                  </button>
                                </>
                              )}
                            </div>

                            {/* Line 3: one quiet status line, coloured text instead of
                                stacked bordered pills (owner: the card was too cluttered). */}
                            <div className="mt-1 flex min-w-0 items-center gap-x-2 gap-y-0.5 flex-wrap text-xs">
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

                          {/* Right: Attendance Percentage & Ratio */}
                          <div className="text-right shrink-0 flex flex-col items-end justify-center pl-2">
                            <span
                              data-private="attendance"
                              className={`text-base font-bold font-outfit tracking-tight leading-none ${
                                currentPct >= targetAttendancePct + 5
                                  ? "text-success-foreground"
                                  : currentPct >= targetAttendancePct
                                    ? "text-warning-foreground"
                                    : "text-danger-foreground"
                              }`}
                            >
                              {currentPct.toFixed(0)}%
                            </span>
                            <span data-private="attendance" className="text-xs font-bold text-text-muted mt-0.5">
                              {attended}/{total}
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar for Ongoing Class */}
                        {isLive && <LiveClassProgress time={cls.time} variant="compact-bar" />}
                      </div>
                    );
                  }

                  /* ── OPTION B: DETAILED SPACIOUS PILL (EXPANDED CARD VIEW) ── */
                  return (
                    <div
                      key={`${cls.courseCode}-${cls.slotName}-${index}`}
                      {...clickable(() => handleCourseClick(cls.courseCode))}
                      className={`relative overflow-hidden rounded-[14px] transition-all duration-300 cursor-pointer text-left border ${taskBorderClass} ${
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

                          {/* Course Attendance % Badge */}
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
                        </div>

                        {/* Middle Row: Title & Course Meta */}
                        <div>
                          <h3 className="font-bold text-base text-text-heading leading-snug font-outfit">
                            {cls.courseTitle}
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
                              <span className="font-bold text-text-primary">{cls.slotVenue || "Room Assigned"}</span>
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
                })}
              </div>
            )}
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
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-surface px-3 text-sm font-semibold text-text-heading shadow-brutal-sm brutal-press"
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

              {/* Shortcuts: pills at the bottom of the page on phones (where the
                  quick actions were), a grid in the panel on wide screens. */}
              <div className="pt-2 xl:hidden">
                <HomeShortcuts all={homeShortcuts} variant="row" />
              </div>
              <div className="hidden xl:block">
                <HomeShortcuts all={homeShortcuts} variant="panel" />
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
                className="w-full bg-white dark:bg-[#080808] border-2 border-border-ink rounded-2xl p-5 shadow-xs text-left"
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
              <div className="p-4 sm:p-5 border-2 border-border-ink rounded-2xl flex items-center justify-between gap-3 bg-surface-secondary">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-2xl bg-secondary text-secondary-foreground border-2 border-border-ink shrink-0">
                    <CalendarIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-text-heading font-outfit truncate">
                      Full Weekly Timetable
                    </h2>
                    <p className="text-xs text-text-muted truncate">Slot matrix, timeslots & classroom venues</p>
                  </div>
                </div>
                {/*
                The sheet's own floating X is off (`showClose={false}`) so the
                close affordance lives in this box, next to the thing it closes.
                "Free Classrooms" and "Attendance" are reachable from the home
                screen, and links inside a dismissible overlay that only swap the
                surface out from under it are a trap to tap by accident.
              */}
                <IconButton onClick={() => setShowTimetableModal(false)} title="Close timetable">
                  <X className="w-4 h-4" />
                </IconButton>
              </div>
              {/* Take the week elsewhere: the phone's calendar (weekly repeating
                  events) or a clean picture for WhatsApp (owner's feature list). */}
              <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
                <button
                  type="button"
                  onClick={async () => {
                    const r = await saveIcs(
                      "AmazeCC-timetable.ics",
                      buildTimetableIcs(timetableMap, { until: lastInstructionalDay(calendarData?.calendars) }),
                    );
                    setIcsNote(r === "downloaded" && isAndroid());
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-brutal-sm brutal-press"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden />
                  Add to calendar
                </button>
                <button
                  type="button"
                  disabled={sharingImage}
                  onClick={async () => {
                    setSharingImage(true);
                    try {
                      const blob = await drawTimetablePng(timetableMap, {
                        title: "My timetable",
                        subtitle: settings?.currSemesterID ? formatSemesterName(settings.currSemesterID) : undefined,
                      });
                      await shareTimetablePng(blob);
                    } finally {
                      setSharingImage(false);
                    }
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-3.5 text-sm font-semibold text-text-heading shadow-brutal-sm brutal-press disabled:opacity-60"
                >
                  <Share2 className="h-4 w-4" aria-hidden />
                  {sharingImage ? "Preparing…" : "Share as image"}
                </button>
              </div>
              {icsNote ? (
                <div className="px-4 pt-3 sm:px-5">
                  <CalendarExportNote file="AmazeCC-timetable.ics" onClose={() => setIcsNote(false)} />
                </div>
              ) : null}
              <div className="p-4 sm:p-5">
                <TimetableGrid attendance={attendanceList} embedded />
              </div>
            </div>
          </BottomSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
