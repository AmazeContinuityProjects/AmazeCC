"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Clock,
  MapPin,
  Sparkles,
  RefreshCcw,
  ChevronRight,
  ChevronLeft,
  Coffee,
  CheckCircle2,
  Calendar as CalendarIcon,
  Search,
  Bug,
  List,
  Layers,
  CalendarDays,
  UserSearch,
  UsersRound,
  Sun,
  Building,
  DoorOpen,
  WifiOff,
  X,
  ChevronDown,
  Fingerprint,
  GraduationCap,
  PenLine,
  Gauge,
  BadgeCheck,
  BarChart3,
  Utensils,
  ListChecks,
} from "lucide-react";

import { AnimatePresence, m } from "framer-motion";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";
import {
  buildAttendanceDayCardsMap,
  AttendanceDay,
  ATTENDANCE_DAYS,
  parseAttendanceTime,
} from "@/lib/attendanceTimetable";
import { summariseAttendance } from "@/lib/attendanceSummary";
import { shouldShowGpa, shouldShowProfilePhoto } from "@/lib/settingsVisibility";
import { analyzeAllCalendars } from "@/lib/analyzeCalendar";
import { getAssetPath } from "@/lib/utils";
import { buildExamRows, classifyExamState } from "@/lib/examSchedule";
import { dateKey } from "@/lib/calendarDay";
import { isLabFatMarked, labFatPapersByDate, labSlotTokens, type LabFatPaper } from "@/lib/labFatWeek";
import { GHOST_BUTTON, SECTION_CHIP, TILE_CARD, TEXT_CAPTION, TEXT_BLOCK } from "@/lib/uiTokens";
import { cn } from "@amazecontinuityprojects/amazeui";
import TimetableGrid from "../attendance/TimetableGrid";
import DesktopCourseDetail from "../attendance/DesktopCourseDetail";
import BiometricLogSubpage from "./BiometricLogSubpage";
import HomeShortcuts from "./HomeShortcuts";
import BottomSheet from "../shared/BottomSheet";
import { useSyncTrigger } from "../shared/useSyncTrigger";
import { useCarouselAutoplayPolicy } from "../tasks/useCarouselAutoplayPolicy";
import {
  EmptyPanel,
  IconButton,
  InsightCarousel,
  StatTile,
  ListShell,
  SegmentedControl,
  useCarousel,
  useHorizontalSwipe,
  type InsightSlide,
} from "../shared/primitives";
import { useAtom, useSetAtom, useAtomValue } from "jotai";
import { isFeedbackModalOpenAtom, feedbackModalCategoryAtom, unifiedIdentityAtom, unifiedAcademicsAtom } from "@/store";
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
  handleReloadRequest: () => Promise<void>;
  onOpenCommandPalette: () => void;
  profileData?: any;
  ODhoursData?: any;
  setGradesDisplayIsOpen?: (open: boolean) => void;
  setODhoursIsOpen?: (open: boolean) => void;
  /** Home quick-actions/shortcuts surface (design-system feature gate). */
  quickActionsEnabled?: boolean;
  /** Home attendance summary tile (design-system feature gate). */
  attendanceSummaryEnabled?: boolean;
  /** Home upcoming-classes/timetable section (design-system feature gate). */
  upcomingClassesEnabled?: boolean;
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
    <div className={TILE_CARD}>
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
            <span className="text-xs font-bold text-red-700 dark:text-red-300 shrink-0">Lab FAT</span>
            <span className="text-xs font-semibold text-text-muted shrink-0">{paper.slot}</span>
            <h3 className="text-sm font-bold text-text-heading truncate">{paper.courseTitle || paper.courseCode}</h3>
          </div>
          <div className="mt-1 flex items-center gap-3 text-xs text-text-secondary font-medium min-w-0">
            <span className="inline-flex items-center gap-1 shrink-0">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {paper.examTime || time || "Time TBA"}
            </span>
            <span className="inline-flex items-center gap-1 truncate">
              <Building className="w-3.5 h-3.5 shrink-0" />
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
            <div className="mt-1 pt-3 border-t border-border-muted grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <p className="text-text-muted">
                Session <span className="block font-semibold text-text-heading">{paper.examSession || "—"}</span>
              </p>
              <p className="text-text-muted">
                Reporting <span className="block font-semibold text-text-heading">{paper.reportingTime || "—"}</span>
              </p>
              <p className="text-text-muted">
                Seat{" "}
                <span className="block font-semibold text-text-heading">
                  {paper.seatNo ? `No. ${paper.seatNo}` : "—"}
                </span>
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
  if (hour < 12) return <>Good morning</>;
  if (hour < 17) return <>Good afternoon</>;
  return <>Good evening</>;
}

function LiveClassBadge({ time, detailed = false }: { time: string; detailed?: boolean }) {
  const [, endRaw] = String(time || "")
    .split("-")
    .map((value) => value.trim());

  return (
    <span
      className={
        detailed
          ? "inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-lg bg-surface-tertiary dark:bg-surface-secondary text-text-secondary border border-border-muted dark:border-border shrink-0"
          : "inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-md bg-surface-tertiary dark:bg-surface-secondary text-text-secondary shrink-0"
      }
    >
      Now · ends {endRaw || "—"}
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

  if (variant === "compact-background" || variant === "detailed-background") {
    return (
      <div
        className="absolute inset-0 bg-indigo-500/10 pointer-events-none transition-[width] duration-200 ease-out"
        style={{ width: `${progressPct}%` }}
      />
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
        className="h-full bg-indigo-500/70 rounded-full transition-[width] duration-200 ease-out"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  );
}

const HomeInsightCarousel = React.memo(function HomeInsightCarousel({ slides }: { slides: readonly InsightSlide[] }) {
  const autoplayMs = useCarouselAutoplayPolicy();
  const carousel = useCarousel(slides.length, autoplayMs);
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
  setActiveProfileSubTab,
  setActiveToolsSubTab,
  handleReloadRequest,
  onOpenCommandPalette,
  profileData: profileDataProp,
  ODhoursData,
  setGradesDisplayIsOpen,
  setODhoursIsOpen,
  quickActionsEnabled = true,
  attendanceSummaryEnabled = true,
  upcomingClassesEnabled = true,
}: SimplifiedMobileHomeProps) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [tasks] = useAtom(tasksAtom);
  const setIsFeedbackOpen = useSetAtom(isFeedbackModalOpenAtom);
  const setFeedbackCategory = useSetAtom(feedbackModalCategoryAtom);
  const unifiedIdentity: UnifiedUserIdentity = useAtomValue(unifiedIdentityAtom);
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);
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
  const designSystemId = useDesignSystemId();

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
      if (!cancelled) setReportCourses(parseCachedCourses(cached as any));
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
  const dayNames: AttendanceDay[] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const todayDayCode: AttendanceDay = dayNames[todayDayIndex];

  const [selectedDay, setSelectedDay] = useState<AttendanceDay>(todayDayCode);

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

  const setPillStyle = (style: "compact" | "detailed") => {
    setSettings((prev: any) => {
      const next = { ...prev, timetablePillStyle: style };
      return next;
    });
  };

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

  const profileName =
    settings?.friendlyName ||
    cachedProfile?.name ||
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
        slotVenue: c.venue ?? undefined,
        totalClasses: c.attendance?.totalClasses ?? 0,
        attendedClasses: c.attendance?.attendedClasses ?? 0,
        attendancePercentage: String(c.attendance?.attendancePercentage ?? 0),
        viewLink: c.attendance?.history ?? [],
      }));
    }
    return [];
  }, [attendanceData?.attendance, unifiedAcademics?.courses]);

  // Courses for the biometric log: slot tokens, venue and title per course.
  // VTOP punches carry a venue (the slot's room) and a wall-clock time, so
  // the subject is the one course whose slots cover that time in that venue.
  const biometricCourses = useMemo(
    () =>
      (Array.isArray(attendanceList) ? attendanceList : []).map((c: any) => ({
        ...c,
        courseTitle: c.courseTitle ?? c.title ?? "",
        slotName: c.slotName ?? c.slotDisplay ?? "",
        slotVenue: c.slotVenue ?? c.venue ?? undefined,
      })),
    [attendanceList],
  );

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
    const creditsVal = marksData?.cgpa?.creditsEarned ?? (unifiedAcademics?.grades as any)?.cgpa?.creditsEarned;
    const creditsNum = Number(creditsVal);
    slides.push({
      id: "credits",
      title: "Credits",
      headline:
        creditsVal !== undefined && creditsVal !== null && creditsVal !== "" && Number.isFinite(creditsNum)
          ? `${creditsNum} cr`
          : "—",
      subline: "Degree Curriculum Earned",
      badge: "Degree",
      onClick: () => {
        setActiveTab("academics");
        setActiveSubTab("curriculum");
      },
    });

    // Slide 3: OD Hours or Alert
    if (criticalCount > 0) {
      slides.push({
        id: "alerts",
        title: "Shortage Alert",
        headline: `${criticalCount} Low`,
        subline: `Courses below ${targetAttendancePct}%`,
        badge: "Warning",
        badgeColor: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
        onClick: () => {
          setActiveTab("academics");
          setActiveSubTab("courses-simplified");
        },
      });
    } else {
      slides.push({
        id: "od",
        title: "On-Duty",
        headline: `${totalODHours} hrs`,
        subline: "Approved On-Duty Total",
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
        headline: nextUpcomingExam.raw.courseCode,
        subline: `${nextUpcomingExam.raw.examDate} • ${nextUpcomingExam.raw.examTime?.split("-")[0] || ""}`,
        badge: nextUpcomingExam.examType || "Exam",
        badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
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
        overallAttendance.percentage > 0
          ? `${overallAttendance.percentage.toFixed(settings?.decimalValues ? 1 : 0)}%`
          : "—",
      sub: `${overallAttendance.attended} of ${overallAttendance.total} attended`,
      badge: overallAttendance.status,
      badgeColor: undefined as string | undefined,
      tone: overallAttendance.status === "Safe" ? "emerald" : overallAttendance.status === "Warning" ? "amber" : "red",
      blur: undefined as string | undefined,
      onClick: () => {
        setActiveTab("predictor");
      },
    }),
    [overallAttendance, settings?.decimalValues, setActiveTab],
  );

  const secondaryTiles = useMemo(
    () =>
      insightSlides.map((s) => ({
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
        blur: s.id === "cgpa" && (settings?.CGPAHidden || settings?.blurGrades) ? "blur-[5px]" : undefined,
        onClick: s.onClick,
      })),
    [insightSlides, settings?.CGPAHidden, settings?.blurGrades],
  );

  const allStatTiles = useMemo(
    () => (attendanceSummaryEnabled ? [attendanceTile, ...secondaryTiles] : [...secondaryTiles]),
    [attendanceSummaryEnabled, attendanceTile, secondaryTiles],
  );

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

  // Classes for the selected day (or day order override)
  const selectedDayClasses = useMemo(() => {
    return timetableMap[effectiveTimetableDay] || [];
  }, [timetableMap, effectiveTimetableDay]);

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
      if (canMissValue <= 0) {
        bunkStatus = "warning";
        bunkText = "0 bunkable";
        bunkSubtext = "On safety margin";
      } else {
        bunkStatus = "safe";
        bunkText = `${canMissValue} bunkable`;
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

  // Formatted date string for selected day based on active calendar week
  const getSelectedDayFormattedDate = () => {
    if (selectedDayMeta) {
      return selectedDayMeta.fullDate.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
    return selectedDay;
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

  if (showBiometricLog) {
    return (
      <BiometricLogSubpage
        onBack={() => setShowBiometricLog(false)}
        courses={biometricCourses}
        calendars={analyzedCalendarResults}
      />
    );
  }

  /**
   * The Home shortcut bar (replaces the block of big quick-action buttons that
   * used to sit at the bottom of this page). Order and pins are the student's,
   * persisted by HomeShortcuts.
   */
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
    {
      key: "grades",
      label: "Grade predictor",
      Icon: GraduationCap,
      onClick: () => window.location.assign(getAssetPath("/predictor/")),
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
    {
      key: "classmates",
      label: "Find classmates",
      Icon: UsersRound,
      onClick: () => {
        try {
          setTypedStorageItem("friend_finder_source", "home");
        } catch {}
        setActiveTab("friend-finder");
      },
    },
    { key: "faculty", label: "Faculty", Icon: UserSearch, onClick: handleOpenFacultySchedule },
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
    { key: "biometric", label: "Biometric log", Icon: Fingerprint, onClick: () => setShowBiometricLog(true) },
    {
      key: "tasks",
      label: "Tasks",
      Icon: ListChecks,
      onClick: () => {
        setActiveTab("tools");
        setActiveToolsSubTab?.("tasks");
      },
    },
    { key: "mess", label: "Mess menu", Icon: Utensils, onClick: () => setActiveTab("hostel") },
  ];

  return (
    <div className="w-full max-w-4xl lg:max-w-none mx-auto lg:mx-0 pt-3 sm:pt-5 md:pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col lg:flex-row items-start gap-6 xl:gap-8 w-full">
        {/* Left Column: Feed, Stats, Timetable, Shortcuts */}
        <div className="w-full lg:flex-1 lg:min-w-0 space-y-6 text-left">
          {designSystemId !== "minimalist" && (
            <>
              {/* ── TOP APP BAR: AVATAR / ICON ABOVE GREETING & CONTROLS (DS-tokenized / Anas neobrutalism parity) ── */}
              <div className="flex flex-wrap items-start justify-between gap-3 px-1">
                <div className="flex min-w-0 flex-1 flex-col items-start text-left">
                  {/* Avatar or AmazeCC Icon Above */}
                  <div
                    className="mb-2"
                    data-private={shouldDisplayProfilePhoto && profileImage ? "identity" : undefined}
                  >
                    {shouldDisplayProfilePhoto && profileImage ? (
                      <img
                        loading="lazy"
                        src={profileImage}
                        alt=""
                        decoding="async"
                        className="h-11 w-11 rounded-[10px] border-2 border-border-ink object-cover shadow-brutal-sm"
                      />
                    ) : (
                      <img
                        loading="lazy"
                        src={getAssetPath("/logo.png")}
                        alt="AmazeCC"
                        decoding="async"
                        className="h-10 w-10 sm:h-11 sm:w-11 object-contain md:hidden"
                      />
                    )}
                  </div>

                  {/* Multiline Greeting & Name Below */}
                  <p
                    className={
                      designSystemId === "neobrutalism"
                        ? "font-hand text-[22px] font-bold text-primary leading-none mb-0.5"
                        : "font-label text-xs font-semibold text-text-muted leading-none mb-1"
                    }
                  >
                    <TimeBasedGreeting />,
                  </p>
                  <h1
                    data-private="identity"
                    className={
                      designSystemId === "neobrutalism"
                        ? "font-title text-[30px] sm:text-[38px] font-extrabold text-text-heading tracking-tight leading-tight break-words max-w-full"
                        : "font-display text-xl sm:text-2xl font-bold text-text-heading tracking-tight leading-tight break-words max-w-full"
                    }
                  >
                    {profileName}
                  </h1>
                </div>

                {/* Action Controls */}
                <div className="ml-auto flex items-center gap-2 pt-0.5">
                  {/* Sync Button */}
                  <button
                    onClick={handleSyncClick}
                    className={`relative hit-expand px-2.5 py-2.5 rounded-[10px] border-2 border-border-ink shadow-brutal-sm transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 text-xs font-bold ${
                      isOffline
                        ? "bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                        : "bg-surface hover:bg-surface-secondary text-text-primary md:hidden"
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
                      <RefreshCcw className={`w-4 h-4 ${isSpinning ? "animate-spin text-indigo-500" : ""}`} />
                    )}
                  </button>

                  {/* Spotlight Search (mobile; sidebar owns search on md+) */}
                  <button
                    onClick={onOpenCommandPalette}
                    className="p-2.5 rounded-[10px] border-2 border-border-ink bg-surface hover:bg-surface-secondary text-text-primary transition-all active:scale-95 cursor-pointer shadow-brutal-sm md:hidden"
                    title="Search (Cmd+K)"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  {/* Desktop shell search affordance (Anas layout delta) */}
                  <button
                    type="button"
                    onClick={onOpenCommandPalette}
                    className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-surface px-3 text-sm text-text-muted shadow-brutal-sm md:inline-flex xl:min-w-[240px]"
                    aria-label="Search"
                    title="Search (Cmd+K)"
                  >
                    <Search className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="flex-1 text-left">Search anything</span>
                    <kbd className="rounded-[6px] border border-border-muted bg-surface-secondary px-1.5 font-mono text-[10px] font-bold text-text-muted">
                      Ctrl K
                    </kbd>
                  </button>
                  {!isOffline ? (
                    <button
                      type="button"
                      onClick={handleSyncClick}
                      aria-label="Sync"
                      className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-brutal-sm md:inline-flex"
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
                    className="p-2.5 rounded-[10px] border-2 border-border-ink bg-surface hover:bg-rose-50 dark:hover:bg-rose-950/30 text-text-primary hover:text-rose-600 dark:hover:text-rose-400 transition-all active:scale-95 cursor-pointer shadow-brutal-sm"
                    title="Report a Bug / Glitch"
                    aria-label="Report a Bug / Glitch"
                  >
                    <Bug className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  </button>
                </div>
              </div>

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
                      value={tile.value}
                      sub={tile.sub}
                      badge={tile.badge}
                      tone={tile.tone}
                      className={cn(
                        tile.onClick && "transition-all hover:scale-[1.01] active:scale-[0.98] group",
                        tile.blur,
                      )}
                    />
                  </div>
                ))}

                {overflowSlides.length > 0 && <HomeInsightCarousel slides={overflowSlides} />}
              </div>
            </>
          )}

          {/* ── TIMETABLE & INTEGRATED ACADEMIC CALENDAR SECTION ── */}
          <div className="space-y-4 text-left">
            {upcomingClassesEnabled && (
              <>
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
                <div className="flex flex-wrap items-end justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-black uppercase leading-none tracking-tight text-text-heading font-outfit sm:text-xl">
                      {calendarWeekHeader}
                    </h2>
                  </div>

                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    {/* Pill Style Selector (Compact 2-Line vs Detailed) */}
                    {!isExamDay && !isHolidayOrOff && (
                      <SegmentedControl
                        options={[
                          {
                            value: "compact" as const,
                            label: "Compact",
                            icon: <List className="w-3.5 h-3.5" />,
                            title: "2-Line Compact Pill View",
                          },
                          {
                            value: "detailed" as const,
                            label: "Detailed",
                            icon: <Layers className="w-3.5 h-3.5" />,
                            title: "Spacious Detailed Card View",
                          },
                        ]}
                        value={pillStyle}
                        onChange={setPillStyle}
                      />
                    )}

                    <div className="flex items-center gap-1.5">
                      {/* One joined control: previous | next. The strip is swipeable
                      too; the chevrons are the affordance a keyboard and screen
                      reader can use without a gesture. */}
                      <div className="order-2 inline-flex h-9 items-stretch rounded-[10px] border-2 border-border-ink bg-surface shadow-brutal-sm">
                        <button
                          onClick={() => goToWeek(weekOffset - 1, -1)}
                          className="relative inline-flex w-9 cursor-pointer items-center justify-center text-text-primary transition-colors first:rounded-l-[8px] last:rounded-r-[8px] hover:bg-surface-secondary after:absolute after:-inset-1 after:content-['']"
                          title="Previous Week"
                          aria-label="Previous Week"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden />
                        </button>
                        <span className="w-px bg-border-muted" aria-hidden />
                        <button
                          onClick={() => goToWeek(weekOffset + 1, 1)}
                          className="relative inline-flex w-9 cursor-pointer items-center justify-center text-text-primary transition-colors first:rounded-l-[8px] last:rounded-r-[8px] hover:bg-surface-secondary after:absolute after:-inset-1 after:content-['']"
                          title="Next Week"
                          aria-label="Next Week"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden />
                        </button>
                      </div>
                      {/* "Today" - the way back, from wherever the selection is. */}
                      {(weekOffset !== 0 || selectedDay !== todayDayCode) && (
                        <button
                          onClick={() => {
                            // Direction from wherever the user currently is, so the
                            // reset slides the same way a swipe from that week would.
                            if (weekOffset !== 0) goToWeek(0, 0 < weekOffset ? 1 : -1);
                            setSelectedDay(todayDayCode);
                          }}
                          className="relative order-1 inline-flex h-9 cursor-pointer items-center rounded-xl bg-primary px-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm transition-transform active:scale-95 after:absolute after:-inset-1 after:content-['']"
                          title="Back to today"
                        >
                          Today
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── INTEGRATED CALENDAR WEEK ROW ──
            Seven circles, one per day, each tinted by what kind of day it is.
            The day kind used to be a pill that spelled it out (`Exam` / `Off` /
            `3 cls`), which at this size was an eight-pixel smudge competing with
            the date for the same band. The words now live in the title and the
            sub-header below; the circle only says "there is something here".

            The circles sit straight on the page — the `rounded-2xl bg-zinc-100`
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
                      className="grid grid-cols-7 gap-1 md:gap-2"
                    >
                      {weekDays.map((item) => {
                        const isSelected = selectedDay === item.dayCode;
                        const count = timetableMap[item.detectedDayOrder || item.dayCode]?.length || 0;
                        const title = weekStripTitle(item, count);
                        const labFatNote = item.isLabFatDay ? " · Lab FAT" : "";
                        const examDay = item.hasExam && !item.isLabFatDay;
                        const holiday = Boolean(item.holidayInfo);
                        // "Off" = nothing to attend: holiday, non-instructional, or
                        // simply no classes. Drawn quietly (dashed, no fill).
                        const off = !examDay && count === 0;

                        return (
                          <button
                            key={item.dayCode}
                            type="button"
                            onClick={() => setSelectedDay(item.dayCode)}
                            title={`${title}${labFatNote}`}
                            aria-label={`${title}${labFatNote}${weekStripExamNote(item.exams.length)}`}
                            aria-pressed={isSelected}
                            aria-current={item.isToday ? "date" : undefined}
                            className={cn(
                              "relative flex h-[64px] w-full min-w-0 max-w-[56px] cursor-pointer flex-col items-center justify-center gap-1 justify-self-center rounded-xl border px-0.5 md:h-[72px] md:max-w-none",
                              "transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                : examDay
                                  ? "border-red-500/50 bg-red-500/10 text-red-600 hover:-translate-y-0.5 dark:text-red-400"
                                  : holiday
                                    ? "border-dashed border-red-500/30 bg-red-500/5 text-red-600 hover:border-red-500/50 dark:text-red-400"
                                    : off
                                      ? "border-dashed border-border-muted bg-transparent text-text-muted hover:border-border-ink/40"
                                      : "border-border-muted bg-surface text-text-heading hover:-translate-y-0.5 hover:border-border-ink/40",
                            )}
                          >
                            <span
                              className={cn(
                                "text-xs font-semibold uppercase leading-none tracking-wider",
                                isSelected ? "text-white/80" : "opacity-80",
                              )}
                            >
                              {item.dayCode}
                            </span>
                            <span className="text-[22px] font-black leading-none tabular-nums font-outfit sm:text-2xl md:text-[28px]">
                              {item.dayNumber}
                            </span>
                            {/* No per-class dots: only days that differ get a word.
                            Off days are dashed. */}
                            {examDay ? (
                              <span
                                aria-hidden
                                className="rounded-[3px] bg-red-500 px-1 text-xs font-bold uppercase leading-none text-white"
                              >
                                Exam
                              </span>
                            ) : null}
                            {/* Today: a small bar along the top edge. */}
                            {item.isToday ? (
                              <span
                                aria-hidden
                                className="absolute left-1/2 top-[-2px] h-1 w-6 -translate-x-1/2 rounded-b-[3px] bg-indigo-500"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </m.div>
                  </AnimatePresence>
                </div>

                {/* Selected Day Sub-Header */}
                <div className="flex items-center justify-between px-1 pt-1">
                  <div>
                    <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                      {getSelectedDayFormattedDate()}
                    </h3>
                    <p className={`${TEXT_CAPTION} font-medium`}>
                      {isLabFatDay ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-extrabold text-red-600 dark:text-red-400">
                            Lab FAT{selectedDayLabFat.length > 1 ? ` ×${selectedDayLabFat.length}` : ""}
                          </span>
                          {stillOnCount > 0
                            ? `· ${stillOnCount} ${stillOnCount === 1 ? "session" : "sessions"} still on`
                            : null}
                        </span>
                      ) : isExamDay ? (
                        `${selectedDayMeta.exams.length} ${selectedDayMeta.exams.length === 1 ? "exam" : "exams"} scheduled`
                      ) : isHolidayOrOff ? (
                        "Academic Holiday / Non-Instructional"
                      ) : (
                        `${selectedDayClasses.length} ${selectedDayClasses.length === 1 ? "session" : "sessions"} scheduled`
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setActiveTab("calendar");
                      }}
                      className="sm:hidden text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-[10px]"
                    >
                      Calendar
                    </button>
                  </div>
                </div>

                {/* Day Order Override Banner (Auto-detected from Academic Calendar) */}
                {selectedDayMeta?.orderInfo && !isExamDay && !isHolidayOrOff && (
                  <div className="p-3 rounded-2xl bg-primary/10 border border-border-muted text-xs font-bold text-primary flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary shrink-0" />
                      <span>{selectedDayMeta.orderInfo} (Applied)</span>
                    </div>
                    <span className="text-xs uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-primary/10 text-primary">
                      Calendar Auto
                    </span>
                  </div>
                )}

                {/* ── VIEWPORT STATE 1: EXAM SCHEDULE DAY ── */}
                {isExamDay ? (
                  <div className="space-y-3">
                    {selectedDayMeta.exams.map((ex: any, idx: number) => (
                      <div key={`${ex.courseCode}-${ex.classId || idx}`} className={`${TILE_CARD} space-y-3`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`${SECTION_CHIP} shrink-0`}>{ex.examCategory || "Exam Day"}</span>
                            {ex.examSession && (
                              <span className={`${SECTION_CHIP} shrink-0`}>Session {ex.examSession}</span>
                            )}
                          </div>
                          <span className={`${TEXT_CAPTION} shrink-0`}>Slot {ex.slot || "—"}</span>
                        </div>

                        <div>
                          <h2 className="text-base sm:text-lg font-bold text-text-heading leading-snug">
                            {ex.courseTitle || "Course Examination"}
                          </h2>
                          <p className={`${TEXT_CAPTION} mt-0.5`}>{ex.courseCode}</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border-muted">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-text-primary font-medium">
                              <Clock className="w-4 h-4 text-text-muted shrink-0" />
                              <span>{ex.examTime || "Morning Session"}</span>
                            </div>
                            {ex.reportingTime && (
                              <p className={`${TEXT_CAPTION} pl-6`}>
                                Reporting: <span className="font-semibold text-text-primary">{ex.reportingTime}</span>
                              </p>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-text-primary font-medium">
                              <Building className="w-4 h-4 text-text-muted shrink-0" />
                              <span>
                                Venue:{" "}
                                <strong className="font-semibold text-text-heading">
                                  {ex.venue || "Hall Assigned"}
                                </strong>
                              </span>
                            </div>
                            {(ex.seatNo || ex.seatLocation) && (
                              <p className={`${TEXT_CAPTION} pl-6`}>
                                Seat:{" "}
                                <strong className="font-semibold text-text-heading">No. {ex.seatNo || "—"}</strong> (
                                {ex.seatLocation || "Row"})
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className={TEXT_CAPTION}>No regular lectures on exam day</span>
                          <button
                            onClick={() => {
                              setActiveTab("academics");
                              setActiveSubTab("schedule");
                            }}
                            className={`${GHOST_BUTTON} px-3 py-1.5`}
                          >
                            Hall Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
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
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 border border-border-muted px-4 py-2 rounded-[10px] active:scale-95 transition-all cursor-pointer"
                        >
                          <CalendarIcon className="w-3.5 h-3.5" /> View Academic Calendar
                        </button>
                      </div>
                    }
                  />
                ) : dayRows.length === 0 ? (
                  /* ── VIEWPORT STATE 3: FREE DAY (NO CLASSES SCHEDULED) ── */
                  <div className="p-8 rounded-[28px] card-surface border border-border-muted text-center space-y-3 shadow-2xs">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto text-primary">
                      <Coffee className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-text-heading font-outfit">No classes on {selectedDay}!</h3>
                      <p className={`${TEXT_CAPTION} mt-1 max-w-xs mx-auto`}>
                        No lectures or lab sessions are scheduled for this day. Enjoy your free time or check free
                        classrooms.
                      </p>
                    </div>
                    <div className="flex justify-center gap-2 pt-1">
                      <button
                        onClick={() => {
                          // Free Classroom lives in Tools, so it is opened there
                          // directly rather than through an Academics value that
                          // Dashboard used to translate into a Tools section switch.
                          setActiveTab("tools");
                          setActiveToolsSubTab?.("free-class");
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 border border-border-muted px-3.5 py-2 rounded-[10px] active:scale-95 transition-all cursor-pointer"
                      >
                        Free Classroom <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ── VIEWPORT STATE 4: REGULAR TIMETABLE CLASSES ── */
                  <div className="space-y-3">
                    {dayRows.map((row: any, index: number) => {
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
                      const { status, minutesUntilStart, attended, total, currentPct, bunkStatus, bunkText } =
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
                          ? "border-red-400 dark:border-red-500/60 ring-1 ring-red-500/20"
                          : taskSummary.total > 0
                            ? "border-amber-400 dark:border-amber-500/60 ring-1 ring-amber-500/20"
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
                              isSelectedCourse ? "lg:ring-2 lg:ring-primary/80 lg:border-primary shadow-sm" : ""
                            } ${
                              isLive
                                ? "bg-surface border-primary shadow-md ring-1 ring-primary/20"
                                : isCompleted
                                  ? "bg-surface-secondary/60 border-border-muted opacity-75 hover:opacity-100"
                                  : "card-surface border-border-muted shadow-xs hover:border-border-ink/40"
                            } hover:scale-[1.006] active:scale-[0.99]`}
                          >
                            {/* Live Progress Background Fill Bar */}
                            {isLive && <LiveClassProgress time={cls.time} variant="compact-background" />}

                            <div className="relative py-3 px-4 z-10 flex items-center justify-between gap-3">
                              {/* Left: 2 Lines of info */}
                              <div className={TEXT_BLOCK}>
                                {/* Line 1: Slot + Title + Status */}
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary shrink-0 border border-border-muted">
                                    {cls.slotName}
                                  </span>
                                  <h3
                                    className="font-bold text-sm text-text-heading truncate font-outfit leading-tight"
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
                                <div className={`flex items-center gap-2 mt-1.5 ${TEXT_CAPTION} flex-wrap`}>
                                  <span className="flex items-center gap-1 font-semibold text-text-primary shrink-0">
                                    <Clock className="w-3 h-3 text-primary" />
                                    {cls.time}
                                  </span>
                                  <span className="text-border-muted">•</span>
                                  <span className="flex items-center gap-1 shrink-0 font-medium text-text-muted">
                                    <MapPin className="w-3 h-3 text-text-muted" />
                                    {cls.slotVenue || "Room Assigned"}
                                  </span>
                                  {cls.faculty && (
                                    <>
                                      <span className="text-border-muted">•</span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const erp = getFacultyErp(cls);
                                          handleOpenFacultySchedule(erp || cls.faculty);
                                        }}
                                        className="inline-flex items-center gap-1 font-semibold text-text-muted hover:text-primary transition-colors cursor-pointer truncate max-w-[140px]"
                                        title="View faculty timetable schedule"
                                      >
                                        <span className="truncate">{cls.faculty}</span>
                                        {getFacultyErp(cls) && (
                                          <span className="text-xs font-mono px-1 rounded bg-surface-secondary text-text-muted">
                                            #{getFacultyErp(cls)}
                                          </span>
                                        )}
                                      </button>
                                    </>
                                  )}
                                  <span className="text-border-muted">•</span>
                                  <span
                                    className={`font-bold inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-xs ${
                                      bunkStatus === "safe"
                                        ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30"
                                        : bunkStatus === "warning"
                                          ? "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30"
                                          : "text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30"
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        bunkStatus === "safe"
                                          ? "bg-emerald-500"
                                          : bunkStatus === "warning"
                                            ? "bg-amber-500"
                                            : "bg-red-500"
                                      }`}
                                    />
                                    {bunkText}
                                  </span>
                                </div>

                                {/* Line 3: Task Badge if pending */}
                                {showTaskBadgeInline && taskSummary.total > 0 && (
                                  <div className="mt-1.5 flex items-center gap-1.5">
                                    <TaskBadge
                                      summary={taskSummary}
                                      onClick={() => {
                                        setActiveTab("tools");
                                        setActiveToolsSubTab?.("tasks");
                                      }}
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Right: Attendance Percentage & Ratio */}
                              <div className="text-right shrink-0 flex flex-col items-end justify-center pl-2">
                                <span
                                  className={`text-base font-black font-outfit tracking-tight leading-none ${
                                    currentPct >= targetAttendancePct + 5
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : currentPct >= targetAttendancePct
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-red-600 dark:text-red-400"
                                  }`}
                                >
                                  {currentPct.toFixed(0)}%
                                </span>
                                <span className="text-xs font-bold text-text-muted mt-0.5">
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
                          className={`relative overflow-hidden rounded-[24px] transition-all duration-300 cursor-pointer text-left border ${taskBorderClass} ${
                            isSelectedCourse ? "lg:ring-2 lg:ring-primary/80 lg:border-primary shadow-sm" : ""
                          } ${
                            isLive
                              ? "bg-surface border-primary shadow-md ring-1 ring-primary/20"
                              : isCompleted
                                ? "bg-surface-secondary/60 border-border-muted opacity-75 hover:opacity-100"
                                : "card-surface border-border-muted shadow-xs hover:border-border-ink/40"
                          } hover:scale-[1.008] active:scale-[0.99]`}
                        >
                          {/* Dynamic Progress Fill Bar */}
                          {isLive && <LiveClassProgress time={cls.time} variant="detailed-background" />}

                          {/* Main Pill Content */}
                          <div className="relative p-5 z-10 flex flex-col justify-between gap-3">
                            {/* Top Row: Slot & Status Badges */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-black tracking-wider uppercase px-2.5 py-1 rounded-[10px] bg-primary/10 text-primary border border-border-muted">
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
                                <span className="text-xs font-bold text-text-muted">
                                  {attended}/{total}
                                </span>
                                <span
                                  className={`text-xs font-black px-2 py-0.5 rounded-lg font-outfit ${
                                    currentPct >= targetAttendancePct + 5
                                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                      : currentPct >= targetAttendancePct
                                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                        : "bg-red-500/10 text-red-600 dark:text-red-400"
                                  }`}
                                >
                                  {currentPct.toFixed(0)}%
                                </span>
                              </div>
                            </div>

                            {/* Middle Row: Title & Course Meta */}
                            <div>
                              <h3 className="font-extrabold text-base text-text-heading leading-snug font-outfit">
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
                                  className="inline-flex items-center gap-1.5 font-bold text-text-primary hover:text-primary transition-colors cursor-pointer group/fac"
                                  title="View faculty timetable schedule"
                                >
                                  <span className="truncate group-hover/fac:underline underline-offset-2">
                                    {cls.faculty || "Faculty Assigned"}
                                  </span>
                                  {getFacultyErp(cls) && (
                                    <span className="text-xs font-mono px-1 py-0.2 rounded bg-surface-secondary text-text-muted border border-border-muted">
                                      #{getFacultyErp(cls)}
                                    </span>
                                  )}
                                </button>
                              </p>
                            </div>

                            {/* Bottom Row: Time, Venue & Bunkable Subtext */}
                            <div className="pt-2 border-t border-border-muted flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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
                                  className={`text-xs font-bold px-2.5 py-1 rounded-xl flex items-center gap-1.5 ${
                                    bunkStatus === "safe"
                                      ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/30"
                                      : bunkStatus === "warning"
                                        ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/30"
                                        : "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border border-red-200/50 dark:border-red-900/30"
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      bunkStatus === "safe"
                                        ? "bg-emerald-500"
                                        : bunkStatus === "warning"
                                          ? "bg-amber-500"
                                          : "bg-red-500"
                                    }`}
                                  />
                                  {bunkText}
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
              </>
            )}

            {/* ── TODAY'S TASKS SECTION (WHEN TASKSINLINEONHOME IS FALSE) ── */}
            {settings?.tasksInlineOnHome === false && todayTasks.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-extrabold text-text-heading font-outfit">
                      Today&apos;s Tasks &amp; Schedule
                    </h3>
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-surface-secondary text-text-primary">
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
                      className="p-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-secondary cursor-pointer transition-colors"
                    >
                      <div className={TEXT_BLOCK}>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`text-xs font-extrabold uppercase px-1.5 py-0.2 rounded border ${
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

            <HomeShortcuts all={homeShortcuts} enabled={quickActionsEnabled} />
          </div>
        </div>

        {/* ── RIGHT COLUMN: DESKTOP COURSE SIDE VIEW PANE (SHOWN ON CLASS CLICK) ── */}
        {selectedCourseObj && (
          <aside className="hidden lg:block w-80 xl:w-96 shrink-0 sticky top-6 self-start animate-in fade-in duration-200">
            <div className="relative">
              <button
                type="button"
                onClick={() => setSelectedCourseCode(null)}
                className="absolute top-4 right-4 z-20 p-1.5 rounded-[10px] border-2 border-border-ink bg-surface hover:bg-surface-secondary text-text-muted hover:text-text-heading transition-colors cursor-pointer shadow-brutal-sm"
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
                className="w-full bg-white dark:bg-[#080808] border border-border-muted/80 rounded-2xl p-5 shadow-xs text-left"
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
              <div className="p-4 sm:p-5 border border-border-muted rounded-2xl flex items-center justify-between gap-3 bg-surface-secondary/60">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-[10px] bg-primary/10 text-primary border border-border-muted shrink-0">
                    <CalendarIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-black text-text-heading font-outfit truncate">
                      Full Weekly Timetable
                    </h2>
                    <p className={`${TEXT_CAPTION} truncate`}>Slot matrix, timeslots & classroom venues</p>
                  </div>
                </div>
                {/*
                The sheet's own floating X is off (`showClose={false}`) so the
                close affordance lives in this box, next to the thing it closes.
                "Free Classroom" and "Attendance" are reachable from the home
                screen, and links inside a dismissible overlay that only swap the
                surface out from under it are a trap to tap by accident.
              */}
                <IconButton onClick={() => setShowTimetableModal(false)} title="Close timetable">
                  <X className="w-4 h-4" />
                </IconButton>
              </div>
              <div className="p-4 sm:p-5">
                <TimetableGrid attendance={attendanceList} />
              </div>
            </div>
          </BottomSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
