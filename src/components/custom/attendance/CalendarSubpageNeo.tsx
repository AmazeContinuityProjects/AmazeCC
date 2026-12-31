"use client";

import { ICON_BUTTON } from "@/lib/uiTokens";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  RefreshCcw,
  Sparkles,
  Gauge,
  BadgeCheck,
  Fingerprint,
} from "lucide-react";
import BiometricLogSubpage from "../mobile/BiometricLogSubpage";
import {
  AvatarDot,
  EmptyPanel,
  GhostButton,
  IconButton,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  SegmentedControl,
  SelectField,
  ToneBadge,
  ToneDot,
} from "../shared/primitives";
import { TILE_CARD, TEXT_BLOCK } from "@/lib/uiTokens";
import {
  buildAttendanceDayCardsMap,
  parseAttendanceTime,
  resolveTeachingDay,
  type AttendanceDayCardsMap,
} from "@/lib/attendanceTimetable";
import { withRegisteredCourseFallback } from "@/lib/registeredCourses";
import {
  activeMonthIndex,
  buildAttendanceByDate,
  buildAttendanceLog,
  buildEnrichedCalendars,
  CALENDAR_TYPES,
  dayHeadline,
  examsOn,
  filterLog,
  findDay,
  hasClasses,
  isExamDay,
  kindLabel,
  relativeDayLabel,
  synthesiseDay,
  todayKey,
  type AttendanceLogRow,
  type CalendarDayEvent,
  type CalendarDayModel,
  type CalendarTypeKey,
  type LogFilter,
} from "@/lib/calendarDay";
import { canonicalSeriesName } from "@/lib/examSeries";
import { createTask, cycleTaskStatus, migrateCustomHomework } from "@/lib/tasksStorage";
import { registeredEventsAtom, tasksAtom } from "@/store/dataAtoms";
import { settingsAtom } from "@/store/settingsAtoms";
import {
  activeAttendanceSubTabAtom,
  activeTabAtom,
  activeToolsSubTabAtom,
  isReloadingAtom,
  unifiedAcademicsAtom,
} from "@/store";
import type { NormalizedCourse } from "@/types/course";
import { shouldShowProfilePhoto } from "@/lib/settingsVisibility";
import { storage } from "@/lib/storage";
import type { EventHubRegistration } from "@/types/data/eventhub";
import { formatSemesterName } from "@/lib/formatSemesterName";
import MonthGrid, { MonthGridSkeleton } from "./MonthGrid";
import DayDetailSheet from "./DayDetailSheet";
import MoodleConnectSheet from "./MoodleConnectSheet";
import TaskEditSheet from "../tasks/TaskEditSheet";
import { downloadCalendar } from "./calendarIcs";

/**
 * The academic calendar.
 *
 * Structure, top to bottom, and each block is a reason to open the page:
 *
 *   1. back + actions      where reload / export / circulars live
 *   2. title block         which calendar, which semester
 *   3. stat cards          how the semester is going, and the way to the timeline
 *   4. month grid          the semester at a glance; a day is one tap away
 *   5. upcoming            the next thing that will cost you marks
 *   6. attendance log      every day that has a record, filterable
 *
 * Tapping a day — in the grid or in the log — opens the same bottom sheet, so
 * there is exactly one place where "what happened on the 12th" is answered.
 * The old page had two: the grid wrote to an inline "Day Details" card while
 * the log's own tooltip showed something else.
 */

const LOG_FILTERS: { value: LogFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "missed", label: "Missed" },
  { value: "present", label: "Full days" },
  { value: "upcoming", label: "Upcoming" },
];

const CALENDAR_OPTIONS = (Object.keys(CALENDAR_TYPES) as CalendarTypeKey[]).map((key) => ({
  value: key,
  label: CALENDAR_TYPES[key],
}));

/** A row in the Upcoming list — one date, and everything happening on it. */
type UpcomingItem = {
  /** Unique across the list, and stable enough to key a React list on. */
  id: string;
  /** Kept so the row can open the day it describes. */
  day: CalendarDayModel;
  tone: string;
  /** The subjects on an exam day, otherwise the headline event's own title. */
  title: string;
  /**
   * Set when the row is something the user registered for. The picture answers
   * "is this mine?" faster than the word "event" does, and it is the user's own
   * photo, already gated on their photo-visibility setting by the time it gets
   * here.
   */
  avatarUrl?: string;
  /** The event's own `detail`, when the title is not already the subject list. */
  subtitle?: string;
  /** One entry per other event on the same date. */
  lines: { title: string; avatarUrl?: string; eventhubId?: string }[];
  /** How many papers, when and where, or whether the college is shut. */
  stats?: string;
  /** The right-hand label. The series name on an exam, else the kind. */
  kindText: string;
  when: Date;
};

/**
 * When and where an exam day's papers sit, and how many there are.
 *
 * A paper's `detail` is packed as `series · time · venue` by `examEventsFor`.
 * The series is already this row's kind label on the right, so repeating it
 * here would say the same word twice and leave the two facts the reader cannot
 * get anywhere else on the row — when, and which room — crowded off the end.
 */
function paperStatsLine(papers: CalendarDayEvent[]): string {
  const times: string[] = [];
  const venues: string[] = [];
  papers.forEach((p) => {
    const tail = (p.detail ?? "")
      .split("·")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(1);
    if (tail[0]) times.push(tail[0]);
    if (tail[1]) venues.push(tail[1]);
  });

  const bits = [`${papers.length} paper${papers.length === 1 ? "" : "s"}`];
  const time = [...new Set(times)].join(" & ");
  const venue = [...new Set(venues)].join(", ");
  if (time) bits.push(time);
  if (venue) bits.push(venue);
  return bits.join(" · ");
}

/** True once an exam's published start time has passed today. */
function examIsPast(event: CalendarDayEvent, day: CalendarDayModel, now: Date): boolean {
  if (day.fullDate.toDateString() !== now.toDateString()) return day.fullDate < now;
  const time = String((event.raw as any)?.examTime ?? "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!time) return false;
  let hour = Number(time[1]);
  const minute = Number(time[2]);
  const meridiem = time[3]?.toUpperCase();
  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  const starts = new Date(day.fullDate);
  starts.setHours(hour, minute, 0, 0);
  return starts <= now;
}

/**
 * Whether the college is open, for a row whose title does not already say.
 *
 * "Nothing scheduled" and "you are expected in" are different days, and a
 * holiday that also carries a club workshop is exactly the row where a reader
 * needs to be told which one they are looking at.
 */
function dayStatsLine(day: CalendarDayModel): string | undefined {
  if (day.dayType === "holiday") return "College closed";
  if (day.dayType === "nonInstructional") return `No classes · ${day.noClassReason ?? "college open"}`;
  return undefined;
}

export default function CalendarSubpage({
  calendars,
  calendarType = "ALL",
  handleCalendarFetch,
  moodleData,
  scheduleData,
  attendanceData,
  ODhoursData,
  handleFetchMoodle,
  IDs,
  currSemesterID,
  targetAttendance = 75,
  onBack,
  onOpenCirculars,
  onOpenCourse,
  dayDetailEnabled = true,
}: {
  calendars?: any;
  calendarType?: CalendarTypeKey;
  /** May return a promise; the reload button disables until it settles. */
  handleCalendarFetch: (type: string) => void | Promise<unknown>;
  moodleData?: any[];
  scheduleData?: any;
  attendanceData?: { attendance?: (NormalizedCourse | any)[] } | (NormalizedCourse | any)[] | any;
  ODhoursData?: any;
  handleFetchMoodle: (username: string, password: string) => void;
  IDs?: any;
  currSemesterID?: string;
  targetAttendance?: number;
  onBack: () => void;
  onOpenCirculars: () => void;
  /**
   * Open a course's own page from a timetable row. Optional — when it is absent
   * the schedule rows render as plain text rather than as buttons that do
   * nothing.
   */
  onOpenCourse?: (courseCode: string) => void;
  /** Design-system feature gate for day detail sheet. */
  dayDetailEnabled?: boolean;
}) {
  const [tasks, setTasks] = useAtom(tasksAtom);
  const [type, setType] = useState<CalendarTypeKey>(calendarType);
  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [reloading, setReloading] = useState(false);
  const globalReloading = useAtomValue(isReloadingAtom);
  const registeredEvents = useAtomValue(registeredEventsAtom);
  const settings = useAtomValue(settingsAtom);
  // Privacy mode covers Home and the sidebar only (owner): real values here.
  const hideAttendance = false;
  const unifiedAcademics = useAtomValue(unifiedAcademicsAtom);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [filter, setFilter] = useState<LogFilter>("all");
  const [selected, setSelected] = useState<CalendarDayModel | null>(null);
  const [notes, setNotes] = useState<Record<string, Record<string, boolean>>>({});
  const [isMoodleOpen, setMoodleOpen] = useState(false);
  const [showBiometric, setShowBiometric] = useState(false);
  const [isTaskSheetOpen, setTaskSheetOpen] = useState(false);
  const setActiveAttendanceSubTab = useSetAtom(activeAttendanceSubTabAtom);

  // Legacy `customHomework` entries become real tasks once, then live in the
  // task store forever. The old page kept re-reading localStorage on every
  // render and prompting with `window.prompt` to add more.
  useEffect(() => {
    setTasks(migrateCustomHomework());
  }, [setTasks]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("uniCC_notes_tracker");
      if (saved) setNotes(JSON.parse(saved));
    } catch {}
  }, []);

  // ---- Derived data ------------------------------------------------------

  const attendanceList = useMemo(() => {
    if (Array.isArray(attendanceData?.attendance)) return attendanceData.attendance;
    if (Array.isArray(attendanceData) && attendanceData.length > 0) return attendanceData;
    if (unifiedAcademics?.courses && unifiedAcademics.courses.length > 0) return unifiedAcademics.courses;
    return [];
  }, [attendanceData, unifiedAcademics]);

  const dayCardsMap: AttendanceDayCardsMap = useMemo(
    () => buildAttendanceDayCardsMap(withRegisteredCourseFallback(attendanceList)),
    [attendanceList],
  );

  /**
   * The user's photo, for the rows that are events they registered for.
   *
   * The three-field fallback is copied from the home screens on purpose: the
   * VTOP profile endpoint has spelled this field three different ways over the
   * years and a rename there should not silently blank every avatar in the app.
   *
   * The visibility gate is applied *here*, before the URL reaches
   * `buildEnrichedCalendars`, rather than at each render site. The model is
   * export-shaped — the day sheet writes it to `.ics` — so a photo that got into
   * the model while the setting was on would have no later chance to notice the
   * user switching it off.
   */
  const profileName = settings?.friendlyName || IDs?.VtopUsername || "You";
  const profileImageUrl = useMemo(() => {
    if (!shouldShowProfilePhoto(settings)) return undefined;
    const profile = storage.profile.get() as any;
    return profile?.image || profile?.photo || profile?.photoBase64 || undefined;
  }, [settings]);

  const months = useMemo(
    () =>
      buildEnrichedCalendars({
        calendars,
        moodle: moodleData,
        schedule: scheduleData,
        attendance: attendanceList,
        od: ODhoursData,
        tasks,
        registeredEvents: registeredEvents as EventHubRegistration[],
        profileImageUrl,
      }),
    [calendars, moodleData, scheduleData, attendanceList, ODhoursData, tasks, registeredEvents, profileImageUrl],
  );

  // Open on the month you are in, or the next one to start. `null` means the
  // user has not chosen, so the month is derived — no effect, no stale state.
  // The old page persisted this to localStorage and reopened the tab months
  // later on a month with nothing in it.
  const effectiveIndex =
    activeIndex === null ? activeMonthIndex(months) : Math.min(activeIndex, Math.max(0, months.length - 1));

  const activeMonth = months[effectiveIndex];

  const attendanceByDate = useMemo(() => buildAttendanceByDate(attendanceList), [attendanceList]);

  /**
   * The morning/evening split in the day log needs to know when each course
   * starts, and a course can hold several slots. The earliest of them is the
   * one that decides which half of the day it sits in.
   */
  const startMinutesByCourse = useCallback(
    (courseCode: string): number | null => {
      let earliest: number | null = null;
      (Object.keys(dayCardsMap) as (keyof AttendanceDayCardsMap)[]).forEach((day) => {
        dayCardsMap[day]?.forEach((cls: any) => {
          const code = cls.courseCode || cls.code;
          if (code !== courseCode) return;
          const start = parseAttendanceTime(String(cls.time).split("-")[0]);
          if (earliest === null || start < earliest) earliest = start;
        });
      });
      return earliest;
    },
    [dayCardsMap],
  );

  const logRows = useMemo(
    () => buildAttendanceLog(attendanceByDate, startMinutesByCourse),
    [attendanceByDate, startMinutesByCourse],
  );

  const visibleRows = useMemo(() => filterLog(logRows, filter), [logRows, filter]);
  const missedCount = useMemo(() => logRows.filter((r) => r.isMissed).length, [logRows]);

  /**
   * The left card: the semester at a glance, rotating.
   *
   * The percentage leads. The two day counts behind it are what the old
   * full-screen timeline existed to show and what a percentage cannot express:
   * a single number cannot say that 61 of 62 days were fine but 9 of them cost
   * you a class. So they get slides rather than a second screen, which is also
   * why the timeline button and the timeline page are gone — nothing was lost
   * with them, only relocated.
   *
   * "Classes done" counts days that carry a record, and "Days missed" counts
   * the subset where something was not present. Both come off the same log the
   * section below renders, so the card and the list can never disagree.
   */

  const today = useMemo(() => {
    const key = todayKey();
    return findDay(months, key)?.day ?? null;
  }, [months]);

  /**
   * Everything still to come, in one chronological list, one row per date.
   *
   * Deliberately not just exams and assignments. The old version of this page
   * had separate cards for "Upcoming Exams" and "Upcoming Tasks" and no place at
   * all for the college's own milestones — CAT, LID, Mid Term Test — so the dates
   * a student plans the whole term around were the only ones the app would not
   * show. Milestones, holidays, on-duty and the unclassified leftovers all land
   * in this one list, each carrying its own tone, and one date-order answers
   * "what is coming" without the user checking four places.
   *
   * One row per *date* rather than per event, because a date can carry a
   * holiday and a club event and three papers at once, and rendering those as
   * five separate rows is what made the list feel like noise. The date leads and
   * the rest of it rides underneath. Deadlines are the exception and keep a row
   * each — see the comment where they are pushed.
   */
  const upcoming = useMemo(() => {
    const now = new Date(clockNow);
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items: UpcomingItem[] = [];

    months.forEach((month) => {
      month.days.forEach((day) => {
        if (day.fullDate.getTime() < midnight.getTime()) return;

        // A deadline is an obligation, not a description of the day. Folding
        // one under "Republic Day" would bury the thing that actually costs
        // marks, so a task or an LMS deadline keeps a row of its own even on
        // a date a holiday or a CAT already owns.
        day.events.forEach((event) => {
          if (event.kind !== "assignment") return;
          items.push({
            id: `${day.dateKey}-due-${event.taskId ?? event.title}`,
            day,
            tone: event.tone,
            title: event.title,
            subtitle: [event.detail, event.courseCode].filter(Boolean).join(" · ") || undefined,
            lines: [],
            stats: undefined,
            kindText: kindLabel(event.kind),
            when: event.dueAt ?? day.fullDate,
          });
        });

        const dated = day.events.filter(
          (e) =>
            e.kind !== "class" &&
            e.kind !== "working" &&
            e.kind !== "assignment" &&
            !(e.kind === "exam" && examIsPast(e, day, now)) &&
            !(e.kind === "milestone" && e.papers?.length && e.papers.every((paper) => examIsPast(paper, day, now))),
        );
        if (!dated.length) return;

        // The same precedence the day sheet leads with, so the sheet and this
        // list can never name different events for one date. It comes back
        // empty on an ordinary teaching day that happens to carry an OD or a
        // club event, and dropping that would lose the event, so fall back to
        // the highest-priority thing on the day.
        const { kind: headlineKind, events: headlineEvents } = dayHeadline({ ...day, events: dated });
        const headline = headlineEvents[0] ?? dated[0];

        // The subjects this row stands for: the papers of a milestone that owns
        // them, or every loose paper when the paper slot is the headline.
        const subjects =
          headlineKind === "milestone"
            ? (headlineEvents[0]?.papers ?? []).filter((paper) => !examIsPast(paper, day, now))
            : headlineKind === "exam"
              ? headlineEvents.filter((paper) => !examIsPast(paper, day, now))
              : [];
        const hasSubjects = subjects.length > 0;

        items.push({
          id: `${day.dateKey}-day-${headlineKind}`,
          day,
          tone: headline.tone,
          // The subjects, not "CAT II". The series is already the kind label on
          // the right of the row, and a row that only says which exam it is
          // does not tell the reader which papers they have to sit.
          title: hasSubjects ? subjects.map((p) => p.title).join(" · ") : headline.title,
          avatarUrl: headline.avatarUrl,
          subtitle: hasSubjects ? undefined : headline.detail,
          // One line per extra, so a holiday and the club event on it read as
          // two things happening rather than one sentence run together.
          lines: dated
            .filter((e) => e !== headline && !subjects.includes(e))
            .map((e) => ({ title: e.title, avatarUrl: e.avatarUrl, eventhubId: e.eventhubId })),
          stats: hasSubjects ? paperStatsLine(subjects) : dayStatsLine(day),
          kindText: hasSubjects ? canonicalSeriesName(subjects[0].series ?? headline.title) : kindLabel(headline.kind),
          when: headline.dueAt ?? day.fullDate,
        });
      });
    });

    return items.sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, 6);
  }, [months, clockNow]);

  const isMoodleConnected = Boolean(moodleData?.length || IDs?.MoodleUsername || IDs?.MoodlePassword);

  // ---- Actions -----------------------------------------------------------

  const openDay = useCallback((day: CalendarDayModel) => setSelected(day), []);

  /**
   * Open a log row.
   *
   * `viewLink` holds dates the published calendar does not cover, so a row can
   * fall outside every month. Those still open: a dead row reads as broken
   * data, and the user cannot tell it apart from "no data here".
   */
  const openLogRow = useCallback(
    (row: AttendanceLogRow) => {
      const found = findDay(months, row.dateKey);
      setSelected(found?.day ?? synthesiseDay(row.attendance));
    },
    [months],
  );

  const toggleNotes = useCallback((courseCode: string, rawDate: string) => {
    setNotes((prev) => {
      const next = {
        ...prev,
        [courseCode]: { ...(prev[courseCode] || {}), [rawDate]: !prev[courseCode]?.[rawDate] },
      };
      try {
        localStorage.setItem("uniCC_notes_tracker", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const handleMonthChange = useCallback((index: number) => setActiveIndex(index), []);

  /**
   * Switching programme loads that calendar.
   *
   * A picker that changes a label and nothing else is worse than no picker: the
   * old page had exactly that, and the only way to make the new type take effect
   * was to remember to press the reload button afterwards. This only fires from
   * a real `onChange`, never on mount, so it cannot duplicate the sync the app
   * already does on startup.
   */
  const requestCalendar = useCallback(
    async (calendarType: CalendarTypeKey) => {
      setReloading(true);
      try {
        await handleCalendarFetch(calendarType);
      } catch {
        // Keep the empty state available if VTOP cannot provide a calendar.
      } finally {
        setReloading(false);
      }
    },
    [handleCalendarFetch],
  );

  const handleTypeChange = useCallback(
    (next: CalendarTypeKey) => {
      setType(next);
      void requestCalendar(next);
    },
    [requestCalendar],
  );

  // ---- Chrome ------------------------------------------------------------

  // Header (owner: the reload icon, bare text and More button looked like
  // three different controls). One family now: "Add to calendar" is the
  // labelled main action and never folds; reload, circulars and LMS are
  // the same bordered buttons and fold into More when the row is full.
  const HEADER_BTN = `${ICON_BUTTON} gap-1.5 !px-3 font-mono text-xs font-semibold uppercase tracking-[0.06em] disabled:opacity-50`;
  const actions = (
    <>
      <button
        type="button"
        data-pinned
        onClick={() => downloadCalendar(months)}
        disabled={months.length === 0}
        title="Add to calendar"
        className={HEADER_BTN}
      >
        <Download className="h-4 w-4" aria-hidden />
        Add to calendar
      </button>
      <IconButton
        onClick={() => {
          void requestCalendar(type);
        }}
        disabled={reloading}
        title="Reload academic calendar"
      >
        <RefreshCcw className={`h-4 w-4 ${reloading ? "animate-spin" : ""}`} />
      </IconButton>
      <button type="button" onClick={onOpenCirculars} title="Academic circulars" className={HEADER_BTN}>
        <FileText className="h-4 w-4" aria-hidden />
        Circulars
      </button>
      <button type="button" onClick={() => setShowBiometric(true)} title="Biometric log" className={HEADER_BTN}>
        <Fingerprint className="h-4 w-4" aria-hidden />
        Biometric log
      </button>
      {!isMoodleConnected ? (
        <button type="button" onClick={() => setMoodleOpen(true)} title="Connect LMS" className={HEADER_BTN}>
          <BookOpen className="h-4 w-4" aria-hidden />
          LMS
        </button>
      ) : null}
    </>
  );

  // Straight to the skip predictor (critique #23: it was only reachable from
  // the Tools hub, while students look for it here).
  const setActiveTab = useSetAtom(activeTabAtom);
  const setActiveToolsSubTab = useSetAtom(activeToolsSubTabAtom);
  const openPredictor = () => {
    setActiveToolsSubTab("attendance-predictor");
    setActiveTab("tools");
  };

  const shellProps = {
    syncedOps: ["calendar"],
    title: "Calendar",
    subtitle: [CALENDAR_TYPES[type], currSemesterID ? formatSemesterName(currSemesterID) : null]
      .filter(Boolean)
      .join(" · "),
    actions,
    onBack,
  };

  if (showBiometric) return <BiometricLogSubpage onBack={() => setShowBiometric(false)} />;

  // ---- Empty state -------------------------------------------------------

  if (months.length === 0 && (reloading || globalReloading)) {
    return (
      <PageShell {...shellProps}>
        <MonthGridSkeleton />
      </PageShell>
    );
  }

  if (months.length === 0) {
    return (
      <PageShell {...shellProps}>
        <EmptyPanel
          icon={<CalendarIcon className="w-7 h-7" />}
          title="No calendar synced yet"
          description="Pick the calendar that matches your programme and load it from VTOP. It syncs alongside your attendance data."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <SelectField value={type} onChange={handleTypeChange} options={CALENDAR_OPTIONS} />
              <GhostButton onClick={() => void requestCalendar(type)} disabled={reloading}>
                <RefreshCcw className="w-3.5 h-3.5" />
                Load calendar
              </GhostButton>
            </div>
          }
        />

        <MoodleConnectSheet
          open={isMoodleOpen}
          onClose={() => setMoodleOpen(false)}
          handleFetchMoodle={handleFetchMoodle}
          IDs={IDs}
        />
      </PageShell>
    );
  }

  // ---- Month screen ------------------------------------------------------

  return (
    <PageShell {...shellProps}>
      {/* Skip predictor and On-duty at the top, where they are noticed
          (teammate review 2026-11-28); a compact pair, not two full rows. */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={openPredictor}
          className="flex min-h-14 cursor-pointer items-center gap-2.5 rounded-[12px] border-2 border-border-ink bg-surface px-3 text-left text-text-heading shadow-brutal-sm brutal-press"
        >
          <Gauge className="h-5 w-5 shrink-0 text-success-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block font-title text-sm font-extrabold leading-tight">Skip plan</span>
            <span className="block text-xs text-text-muted">Classes you can skip</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveAttendanceSubTab("od")}
          className="flex min-h-14 cursor-pointer items-center gap-2.5 rounded-[12px] border-2 border-border-ink bg-surface px-3 text-left text-text-heading shadow-brutal-sm brutal-press"
        >
          <BadgeCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0">
            <span className="block font-title text-sm font-extrabold leading-tight">On-duty</span>
            <span className="block text-xs text-text-muted">Hours and records</span>
          </span>
        </button>
      </div>
      {/* ── Month grid, first on the page (owner: the calendar is the most
          important part and the page felt cluttered). One header row:
          ‹ month › and Today; the programme picker sits under the grid. ── */}
      <div className={TILE_CARD}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleMonthChange(Math.max(0, effectiveIndex - 1))}
              disabled={effectiveIndex <= 0}
              aria-label="Previous month"
              className="relative hit-expand inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-text-primary hover:bg-surface-secondary disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <h2 className="truncate font-display text-base sm:text-lg font-bold uppercase leading-none text-text-heading">
              {activeMonth.label}
            </h2>
            <button
              type="button"
              onClick={() => handleMonthChange(Math.min(months.length - 1, effectiveIndex + 1))}
              disabled={effectiveIndex >= months.length - 1}
              aria-label="Next month"
              className="relative hit-expand inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-text-primary hover:bg-surface-secondary disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {today ? (
            <button
              type="button"
              onClick={() => openDay(today)}
              title={todaySummary(today, dayCardsMap)}
              aria-label={`Open today: ${todaySummary(today, dayCardsMap)}`}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[8px] border-2 border-border-ink bg-secondary px-2.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-secondary-foreground cursor-pointer"
            >
              <ToneDot tone={todayTone(today)} size="md" />
              Today
            </button>
          ) : null}
        </div>

        <div className="mt-3">
          <MonthGrid
            months={months}
            activeIndex={effectiveIndex}
            onMonthChange={handleMonthChange}
            onSelectDay={openDay}
            selectedDateKey={selected?.dateKey ?? null}
            hideAttendance={hideAttendance}
            showMonthTabs={false}
          />
        </div>

        <div className="mt-3 flex items-center gap-2 border-t-2 border-border-muted pt-3">
          <span className="shrink-0 font-label text-xs font-bold text-text-muted">Programme</span>
          <div className="min-w-0 flex-1">
            <SelectField value={type} onChange={handleTypeChange} options={CALENDAR_OPTIONS} size="md" />
          </div>
        </div>
      </div>

      {/* Stat carousels removed (owner): the calendar and the Skip predictor
          carry these numbers. */}

      {/* ── Upcoming ──
          One date-ordered list of everything still to come — exams, deadlines,
          milestones (CAT, LID, Mid Term Test), holidays, on-duty and whatever
          else the college published that this app has no category for. One row
          per date, so a holiday and the club event on it read as one day rather
          than two rows. Each row keeps its own tone, so the kind reads without
          reading the title. */}
      <section className="space-y-2.5">
        <SectionHeader icon={Sparkles} title="Upcoming" count={upcoming.length} />
        {upcoming.length === 0 ? (
          // A next step, not a dead end (critique #32).
          <EmptyPanel
            variant="dashed"
            title="Nothing scheduled ahead."
            description="Exams, holidays and LMS deadlines show up here."
          />
        ) : (
          <ListShell>
            {upcoming.map((item) => (
              /* The whole row is the hit target. A small affordance in the
                 corner would mean aiming at it, and these are the rows a user
                 scans fastest — the whole point is to get from "CAT II is
                 coming" to the day's detail in one press. */
              <button
                key={item.id}
                type="button"
                onClick={() => openDay(item.day)}
                className="flex w-full items-start gap-3 py-3 px-4 text-left transition-colors hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mint"
              >
                {/* A dot, not a pill, and on the title's line rather than the
                    row's centre. The pill was the widest thing on the row and
                    it said something the dot already says in colour, so it
                    pushed the title — the part worth reading — off the line. */}
                <ToneDot tone={item.tone} size="md" className="mt-[7px]" />
                <div className={TEXT_BLOCK}>
                  <div className="flex items-center gap-2">
                    <AvatarDot src={item.avatarUrl} name={profileName} />
                    <div className={TEXT_BLOCK}>
                      <ListRowText
                        title={item.title}
                        titleTag="h4"
                        subtitle={item.subtitle}
                        right={
                          <span className="flex items-center gap-2">
                            {/* The kind moves to the right in small type rather than
                                disappearing: the dot carries it at a glance, the
                                word makes it unambiguous. On an exam day this is the
                                series name, so the title can be the subjects. */}
                            <span className="font-label text-xs font-bold text-text-muted">{item.kindText}</span>
                            <ToneBadge tone={item.tone}>{relativeDayLabel(item.when)}</ToneBadge>
                          </span>
                        }
                      />
                    </div>
                  </div>
                  {/* Anything else happening on the same date, one per line so
                      each stays readable instead of running together. */}
                  {item.lines.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {item.lines.map((line, i) => (
                        <li key={i} className="flex items-center gap-2 text-xs text-text-muted">
                          <AvatarDot src={line.avatarUrl} name={profileName} />
                          <span className="truncate">{line.title}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.stats && <p className="mt-1 text-xs font-medium text-text-muted">{item.stats}</p>}
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-text-muted mt-0.5" />
              </button>
            ))}
          </ListShell>
        )}
      </section>

      {/* ── Attendance log ──
          The timeline is gone, and so is its button. It used to be a
          full-screen subpage for the same two numbers the left carousel now
          carries, so it was a second place to look and a second way to get
          back; this list is the per-day detail behind them. */}
      <section className="space-y-2.5">
        <SectionHeader
          icon={Clock}
          title="Attendance log"
          count={hideAttendance ? undefined : visibleRows.length}
          right={
            !hideAttendance && missedCount > 0 ? <ToneBadge tone="red">{missedCount} with a miss</ToneBadge> : null
          }
        />

        {hideAttendance ? (
          <EmptyPanel
            variant="dashed"
            title="Attendance log is hidden"
            description="Turn off attendance privacy to view the log."
          />
        ) : visibleRows.length === 0 ? (
          <>
            <SegmentedControl options={LOG_FILTERS} value={filter} onChange={setFilter} grow scroll />
            <EmptyPanel variant="dashed" title="No records under this filter." />
          </>
        ) : (
          <>
            <SegmentedControl options={LOG_FILTERS} value={filter} onChange={setFilter} grow scroll />
            <ListShell>
              {visibleRows.map((row) => (
                <LogRow key={row.dateKey} row={row} onClick={() => openLogRow(row)} />
              ))}
            </ListShell>
          </>
        )}
      </section>

      {/* ── Overlays ── */}
      {selected ? (
        <DayDetailSheet
          day={selected}
          onClose={() => setSelected(null)}
          dayCardsMap={dayCardsMap}
          attendanceByDate={attendanceByDate}
          onCycleTask={(id) => setTasks(cycleTaskStatus(id))}
          onAddTask={() => setTaskSheetOpen(true)}
          notes={{
            hasNotes: (courseCode, rawDate) => notes[courseCode]?.[rawDate] === true,
            onToggleNotes: toggleNotes,
          }}
          isMoodleConnected={isMoodleConnected}
          onConnectMoodle={() => setMoodleOpen(true)}
          onOpenCourse={onOpenCourse}
          enabled={dayDetailEnabled}
        />
      ) : null}

      <MoodleConnectSheet
        open={isMoodleOpen}
        onClose={() => setMoodleOpen(false)}
        handleFetchMoodle={handleFetchMoodle}
        IDs={IDs}
      />

      <TaskEditSheet
        isOpen={isTaskSheetOpen}
        onClose={() => setTaskSheetOpen(false)}
        onSave={(draft) => {
          // The day the user tapped is a *default*, not a decision: if they set
          // a deadline in the form, that wins.
          setTasks(
            createTask({
              ...draft,
              dueDate: draft.dueDate ?? (selected ? selected.fullDate.toISOString() : undefined),
            }),
          );
          setTaskSheetOpen(false);
        }}
      />
    </PageShell>
  );
}

/**
 * One day in the log.
 *
 * The whole row is the hit target: a log is scanned, not pointed at, and the
 * old page made the user hit a chevron to get to a day that had exactly one
 * destination.
 */
function LogRow({ row, onClick }: { row: AttendanceLogRow; onClick: () => void }) {
  const { attendance } = row;
  const sub =
    attendance.held > 0
      ? [
          `${attendance.present}/${attendance.held} present`,
          attendance.absent > 0 ? `${attendance.absent} missed` : null,
          attendance.onDuty > 0 ? `${attendance.onDuty} on duty` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "No classes recorded";

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-start gap-3 py-3 px-4 text-left transition-colors hover:bg-surface-hover active:bg-surface-secondary cursor-pointer"
    >
      <ToneDot tone={row.tone} size="md" className="mt-[7px]" />
      <div className={TEXT_BLOCK}>
        <ListRowText
          title={row.dateObj.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
          titleTag="h3"
          subtitle={`${row.weekday} · ${sub}`}
          right={
            // Same treatment as the Upcoming rows: the dot carries the status in
            // colour and the word confirms it, so the date — the thing you are
            // scanning for — keeps the width.
            <span className="font-label text-xs font-bold text-text-muted">{row.label}</span>
          }
        />
      </div>
      <ChevronRight className="w-4 h-4 shrink-0 text-text-muted mt-0.5" />
    </button>
  );
}

/**
 * How many classes this *day* puts on the date.
 *
 * Takes the day model rather than a bare `Date` so a published day order can be
 * honoured: on a rescheduled Saturday the count has to come from the weekday
 * being followed, or the month header and the day sheet disagree about the same
 * date.
 */
function countClasses(dayCardsMap: AttendanceDayCardsMap, day: CalendarDayModel): number {
  const key = resolveTeachingDay(day.fullDate, day.dayOrder);
  return (dayCardsMap?.[key] ?? []).length;
}

/**
 * Today's status dot for the month header.
 *
 * Mirrors what the day sheet's own pill says, so the two never disagree about
 * whether today is a teaching day.
 */
function todayTone(day: CalendarDayModel): string {
  if (day.dayType === "holiday") return "emerald";
  if (isExamDay(day)) return "red";
  if (!hasClasses(day)) return "sky";
  return day.attendance.absent > 0 ? "red" : "emerald";
}

function todaySummary(day: CalendarDayModel | null, dayCardsMap: AttendanceDayCardsMap): string {
  if (!day) return "Not in the calendar";
  if (day.dayType === "holiday") return "Holiday · college closed";
  if (isExamDay(day)) {
    const papers = examsOn(day).length;
    return `Today · ${papers} paper${papers === 1 ? "" : "s"}`;
  }
  if (!hasClasses(day)) return "Today · no classes";
  if (day.attendance.held > 0) {
    return `Today · ${day.attendance.present}/${day.attendance.held} present${
      day.attendance.absent ? ` · ${day.attendance.absent} missed` : ""
    }`;
  }
  if (day.dayType === "other") return "Today · not in the calendar";
  const live = countClasses(dayCardsMap, day);
  return live > 0 ? `Today · ${live} class${live === 1 ? "" : "es"}` : "Today · no classes";
}
