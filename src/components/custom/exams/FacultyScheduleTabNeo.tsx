"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { ChevronDown, ChevronRight, ChevronUp, GraduationCap, Search, Users } from "lucide-react";
import { attendanceDataAtom, marksDataAtom } from "@/store/dataAtoms";
import { settingsAtom } from "@/store/settingsAtoms";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { loadFacultyRoster, type FacultyRosterEntry } from "@/lib/vitfacService";
import { FacultyCard, type FacultyProfile } from "./FacultyInfoTab";
import BottomSheet from "../shared/BottomSheet";
import { EmptyPanel, ListShell, ListSkeleton, PageShell, SectionHeader, SegmentedControl } from "../shared/primitives";
import { LIST_ROW, SEARCH_FIELD } from "@/lib/uiTokens";
import FacultyScheduleModal from "./FFCS/components/modals/FacultyScheduleModal";
import { VitfacReviewPill, FacultyAvatar } from "./FFCS/components/FacultyReviewSheet";
import { assignCourseAccents } from "@/lib/courseColors";
import { courseDisplayName } from "../mobile/courseDisplayName";
import {
  buildFacultyNameGroups,
  facultyNameMatches,
  findFirstMatchingGroup,
  facultyGroupToAddedCourses,
  facultySchedulePeriods,
  loadFacultyOfferings,
  type FacultyNameGroup,
} from "./FFCS/logic/facultyGroups";
import { entriesForDay } from "./FFCS/components/modals/FacultyDayView";
import { facultyNowLabel, facultyNowStatus } from "@/lib/facultyNow";
import { useNowMinute } from "@/lib/useNow";
import type { TimetableState } from "@/lib/ffcsTypes";
import {
  FINAL_FFCS_REPORTS,
  GLOBAL_SEMESTER_CHANGE_EVENT,
  broadcastGlobalSemesterChange,
  finalSemesterToVtopId,
  getSelectedFinalSemesterId,
  mapToFinalSemesterId,
  type FinalFFCSSemesterId,
} from "@/lib/ffcsReports";
import { splitSlots } from "@/lib/slots";
import type { NormalizedFaculty } from "@/types/faculty";
import type { NormalizedCourse } from "@/types/course";
import { normalizeCourse } from "@/lib/courseNormalizer";

/**
 * The faculties on the courses in the reader's active FFCS timetable.
 *
 * One of three sources that decide who counts as "your" professor — the current
 * timetable (VTOP attendance) and the current semester (VTOP marks) are the
 * other two and are read from jotai inside the component. This one is the
 * *planned* set: what the reader is building in the FFCS planner, which need
 * not be enrolled yet.
 *
 * Reads both `ffcs_timetables` and `ffcs_activeTimetableId` — the hook that owns
 * them (`useTimetables`) is the planner's, so this page reads the same storage
 * keys directly rather than dragging that hook in. Returns nothing rather than
 * throwing when the storage is absent or corrupt; a reader who has never opened
 * the planner simply contributes no names here.
 */
export interface CurrentCourseFacultyRef {
  name: string;
  employeeId?: string;
  classId?: string;
  courseCode?: string;
  slot?: string;
  faculty?: NormalizedFaculty;
  course?: NormalizedCourse;
}

export function readCurrentCourseRefs(): CurrentCourseFacultyRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("ffcs_timetables");
    if (!raw) return [];
    const timetables = JSON.parse(raw) as TimetableState[];
    const activeId = window.localStorage.getItem("ffcs_activeTimetableId");
    const active = timetables.find((t) => t.id === activeId) ?? timetables[0];
    if (!active?.courses?.length) return [];

    const refs: CurrentCourseFacultyRef[] = [];
    for (const course of active.courses) {
      const normalized = normalizeCourse(course);
      const name = normalized.faculty.name || String(course?.faculty ?? "").trim();
      const employeeId = normalized.faculty.employeeId || String(course?.employeeId ?? "").trim() || undefined;
      const classId = normalized.classId || String(course?.classId ?? "").trim() || undefined;
      const courseCode = normalized.code || String(course?.code ?? "").trim() || undefined;
      const slot = normalized.slotDisplay || (Array.isArray(course?.slots) ? course.slots.join("+") : undefined);
      if (name || employeeId) {
        refs.push({ name, employeeId, classId, courseCode, slot, faculty: normalized.faculty, course: normalized });
      }
    }
    return refs;
  } catch {
    return [];
  }
}

export function readCurrentCourseFaculties(): string[] {
  const refs = readCurrentCourseRefs();
  const seen = new Set<string>();
  const names: string[] = [];
  for (const ref of refs) {
    if (ref.name && !seen.has(ref.name)) {
      seen.add(ref.name);
      names.push(ref.name);
    }
  }
  return names;
}

/** Matching key for a course code: "BCSE204L", "BCSE204P" and "BCSE204(L)" all give "BCSE204". */
function courseKey(code: string | null | undefined): string {
  return String(code ?? "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/\([A-Z]+\)$/, "")
    .replace(/(ETH|ELA|EPJ|TH|LO|[LPE])$/, "");
}

/**
 * Find a faculty schedule.
 *
 * The page the home screen's "Find Faculty Schedule" button opens. The list is
 * the grade-history grammar — a `SectionHeader` over a `ListShell` of tappable
 * rows — with one deliberate difference: the faculties on the reader's own
 * courses are hoisted into a section above everyone else, because "which of my
 * professors is free when" is the question this page is actually asked. The
 * search bar sits above both and reaches every faculty on the report, so the
 * hoisting costs nothing for a name the reader is only now remembering.
 */
/**
 * Draw a long list a page at a time (owner: browsing all ~900 faculty
 * lagged). The next page renders when the end comes into view.
 */
function ProgressiveList<T>({
  items,
  render,
  pageSize = 40,
}: {
  items: T[];
  render: (item: T) => React.ReactNode;
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  const sentinel = useRef<HTMLDivElement | null>(null);
  // A new list (a search) starts from the first page again.
  useEffect(() => setShown(pageSize), [items, pageSize]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= items.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setShown((n) => Math.min(n + pageSize, items.length));
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown, items.length, pageSize]);
  return (
    <>
      {items.slice(0, shown).map(render)}
      {shown < items.length ? (
        <div ref={sentinel} className="px-4 py-3 text-center font-mono text-xs text-text-muted">
          <button
            type="button"
            onClick={() => setShown((n) => Math.min(n + pageSize, items.length))}
            className="min-h-11 cursor-pointer hover:underline"
          >
            Showing {shown} of {items.length} · load more
          </button>
        </div>
      ) : null}
    </>
  );
}

export default function FacultyScheduleTab({
  onBack,
  handleReloadRequest,
}: {
  onBack?: () => void;
  /**
   * The shell's reload action. A semester switch goes through it so the new
   * term's data is synced (it forces a full sync) instead of only relabeling
   * the page — optional so bare renders (tests, standalone mounts) keep the
   * legacy local+global relabel.
   */
  handleReloadRequest?: (semesterId?: string, modeId?: string) => Promise<void>;
}) {
  const [settings, setSettings] = useAtom(settingsAtom);
  const globalFinalSemester = useMemo(
    () => mapToFinalSemesterId(settings?.currSemesterID) ?? getSelectedFinalSemesterId(),
    [settings?.currSemesterID],
  );
  const [semesterId, setSemesterId] = useState<FinalFFCSSemesterId>(globalFinalSemester);
  const [groups, setGroups] = useState<FacultyNameGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [ffcsRefs, setFfcsRefs] = useState<CurrentCourseFacultyRef[]>([]);
  /**
   * `true` when this page was opened from the simplified mobile home, whose
   * "Find Faculty Schedule" button asks for the faculties on the reader's
   * *enrolled* courses. The planner's drafts are then left out of the hoisted
   * section: a plan is not an enrolment, and on the home screen the two read
   * as the same claim ("my professor") — which is the pollution this guards
   * against. Written by the home's launch handler as
   * `faculty_schedule_source = "home"`, read once here, and cleared on
   * unmount so a later launch (header nav, app library, command palette)
   * starts from the default again.
   */
  const [openedFromHome, setOpenedFromHome] = useState(false);
  const launchSourceRead = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedErp, setSelectedErp] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Sync when global semester changes in settingsAtom
  useEffect(() => {
    if (globalFinalSemester) setSemesterId(globalFinalSemester);
  }, [globalFinalSemester]);

  // Sync on window event or storage event
  useEffect(() => {
    const handleGlobalChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ semesterId?: FinalFFCSSemesterId }>;
      const nextSem = customEvent.detail?.semesterId || getSelectedFinalSemesterId();
      if (nextSem && nextSem !== semesterId) {
        setSemesterId(nextSem);
      }
    };

    window.addEventListener(GLOBAL_SEMESTER_CHANGE_EVENT, handleGlobalChange);
    window.addEventListener("storage", handleGlobalChange);
    return () => {
      window.removeEventListener(GLOBAL_SEMESTER_CHANGE_EVENT, handleGlobalChange);
      window.removeEventListener("storage", handleGlobalChange);
    };
  }, [semesterId]);

  const handleSemesterSwitch = useCallback(
    (next: FinalFFCSSemesterId) => {
      if (next === semesterId) return;
      setSemesterId(next);
      if (handleReloadRequest) {
        void handleReloadRequest(finalSemesterToVtopId(next));
      } else {
        broadcastGlobalSemesterChange(next);
        setSettings((prev) => ({ ...prev, currSemesterID: finalSemesterToVtopId(next) }));
      }
    },
    [semesterId, handleReloadRequest, setSettings],
  );

  // The current timetable (attendance) and the current semester's enrolled
  // courses (marks) are global jotai atoms, so this page reads them directly
  // rather than threading two more props down through Dashboard — the atoms are
  // the same ones Main already populates on sync.
  const [attendanceData] = useAtom(attendanceDataAtom);
  const [marksData] = useAtom(marksDataAtom);

  // The report is the planner's cache to share: read it first, fetch the CSV
  // only when the reader has never been there. A failed load leaves `groups`
  // empty and the empty state explains why.
  //
  // The launch source is read once per mount (the flag is a launch signal, not
  // state — re-reading it after a semester switch or React's StrictMode re-run
  // would race with the unmount clear), and `openedFromHome` joins the deps of
  // the load below so the refs are rebuilt the moment it is known to be `true`.
  useEffect(() => {
    if (launchSourceRead.current) return;
    launchSourceRead.current = true;
    try {
      if (window.localStorage.getItem("faculty_schedule_source") === "home") {
        setOpenedFromHome(true);
      }
    } catch {}
  }, []);

  useEffect(
    () => () => {
      try {
        window.localStorage.removeItem("faculty_schedule_source");
      } catch {}
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFfcsRefs(openedFromHome ? [] : readCurrentCourseRefs());
    (async () => {
      try {
        const offerings = await loadFacultyOfferings(semesterId);
        if (!cancelled) setGroups(buildFacultyNameGroups(offerings));
      } catch {
        // No report available — the empty state below is the message.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [semesterId, openedFromHome]);

  // Handle external navigation target (e.g. from SimplifiedMobileHome)
  useEffect(() => {
    if (typeof window === "undefined" || groups.length === 0) return;
    try {
      const targetErp = window.localStorage.getItem("faculty_schedule_target_erp");
      const targetName = window.localStorage.getItem("faculty_schedule_target_name");
      if (targetErp) {
        window.localStorage.removeItem("faculty_schedule_target_erp");
        const match = findFirstMatchingGroup(groups, targetName || "", targetErp);
        if (match) {
          setSelected(match.canonical);
          setSelectedErp(match.erpId || targetErp);
        }
      } else if (targetName) {
        window.localStorage.removeItem("faculty_schedule_target_name");
        const match = findFirstMatchingGroup(groups, targetName);
        if (match) {
          setSelected(match.canonical);
          setSelectedErp(match.erpId || null);
        }
      }
    } catch {}
  }, [groups]);

  /**
   * Union all course references across the app's three sources:
   *  1. the FFCS planner's registration — what they are *planning* to take;
   *  2. the current timetable — VTOP attendance rows;
   *  3. the current semester — VTOP marks rows.
   */
  const currentCourseRefs = useMemo<CurrentCourseFacultyRef[]>(() => {
    const refs: CurrentCourseFacultyRef[] = [...ffcsRefs];

    const rawMarksCourses = (marksData as { courses?: unknown } | null)?.courses;
    const marksCoursesList = Array.isArray(rawMarksCourses)
      ? rawMarksCourses
      : rawMarksCourses && typeof rawMarksCourses === "object"
        ? Object.values(rawMarksCourses)
        : [];

    for (const raw of marksCoursesList) {
      const normCourse = normalizeCourse(raw);
      const name = normCourse.faculty.name || String((raw as any)?.faculty ?? "").trim();
      const employeeId = normCourse.faculty.employeeId || String((raw as any)?.employeeId ?? "").trim() || undefined;
      const classId = normCourse.classId || String((raw as any)?.classId ?? "").trim() || undefined;
      const courseCode =
        normCourse.code || normCourse.baseCode || String((raw as any)?.courseCode ?? "").trim() || undefined;
      if (name || classId || employeeId) {
        refs.push({ name, employeeId, classId, courseCode, faculty: normCourse.faculty, course: normCourse });
      }
    }

    const attendanceItems = (attendanceData as { attendance?: unknown[] } | null)?.attendance;
    if (Array.isArray(attendanceItems)) {
      for (const raw of attendanceItems) {
        const normCourse = normalizeCourse(raw);
        const name = normCourse.faculty.name || String((raw as any)?.faculty ?? "").trim();
        const employeeId = normCourse.faculty.employeeId || String((raw as any)?.employeeId ?? "").trim() || undefined;
        const classId = normCourse.classId || String((raw as any)?.classId ?? "").trim() || undefined;
        const courseCode =
          normCourse.code || normCourse.baseCode || String((raw as any)?.courseCode ?? "").trim() || undefined;
        const slot = normCourse.slotDisplay || String((raw as any)?.slotName ?? "").trim() || undefined;
        if (name || classId || employeeId) {
          refs.push({ name, employeeId, classId, courseCode, slot, faculty: normCourse.faculty, course: normCourse });
        }
      }
    }

    return refs;
  }, [ffcsRefs, marksData, attendanceData]);

  /**
   * Resolves which groups belong to the reader's own courses, leveraging ERP IDs
   * and class IDs to accurately match each faculty member's full schedule.
   */
  /** Group key → your courses that matched it (by ERP ID, class, code or name). */
  const matchedRefs = useMemo(() => {
    const keys = new Map<string, CurrentCourseFacultyRef[]>();
    const add = (key: string, ref: CurrentCourseFacultyRef) => {
      const list = keys.get(key) ?? [];
      list.push(ref);
      keys.set(key, list);
    };

    for (const ref of currentCourseRefs) {
      // 1. Direct ERP ID match
      if (ref.employeeId) {
        const match = findFirstMatchingGroup(groups, ref.name, ref.employeeId);
        if (match) {
          add(match.key, ref);
          continue;
        }
      }

      // 2. Class ID match against report offerings
      if (ref.classId) {
        const match = groups.find((g) =>
          g.offerings.some((o) => o.CLASS_ID && o.CLASS_ID.toUpperCase() === ref.classId!.toUpperCase()),
        );
        if (match) {
          add(match.key, ref);
          continue;
        }
      }

      // 3. Course Code + Slot match
      if (ref.courseCode && (ref.slot || ref.name)) {
        const match = groups.find((g) =>
          g.offerings.some((o) => {
            const cleanRefCode = ref.courseCode!.toUpperCase().replace(/\([LPT]\)$/i, "");
            const cleanOCode = o.CODE.toUpperCase().replace(/\([LPT]\)$/i, "");
            if (
              cleanRefCode !== cleanOCode &&
              !cleanRefCode.startsWith(cleanOCode) &&
              !cleanOCode.startsWith(cleanRefCode)
            ) {
              return false;
            }
            if (ref.slot && o.SLOT) {
              const oSlots = splitSlots(o.SLOT);
              const refSlots = splitSlots(ref.slot);
              const overlaps = refSlots.some((s) => oSlots.includes(s));
              if (overlaps) {
                return !ref.name || facultyNameMatches(o.FACULTY, ref.name);
              }
            }
            return ref.name ? facultyNameMatches(o.FACULTY, ref.name) : false;
          }),
        );
        if (match) {
          add(match.key, ref);
          continue;
        }
      }

      // 4. Name match fallback
      if (ref.name) {
        const match = findFirstMatchingGroup(groups, ref.name);
        if (match) {
          add(match.key, ref);
        }
      }
    }

    return keys;
  }, [groups, currentCourseRefs]);
  const currentKeys = useMemo(() => new Set(matchedRefs.keys()), [matchedRefs]);

  // Same colour per course as Home and Academics.
  useMemo(() => assignCourseAccents(currentCourseRefs.map((r) => r.courseCode)), [currentCourseRefs]);

  /** Your courses this faculty teaches (owner: names, not codes). */
  const myCoursesFor = useCallback(
    (group: FacultyNameGroup) => {
      const out: { key: string; code: string; name: string }[] = [];
      for (const ref of matchedRefs.get(group.key) ?? []) {
        const key = courseKey(ref.courseCode);
        if (!key || out.some((c) => c.key === key)) continue;
        const offering = group.offerings.find((o) => courseKey(o.CODE) === key);
        const name = courseDisplayName(ref.course?.title || offering?.TITLE) || ref.courseCode || "";
        if (name) out.push({ key, code: ref.courseCode!, name });
      }
      return out;
    },
    [matchedRefs],
  );

  const query = search.trim().toLowerCase();

  /** Name spellings and course code/title — a reader may search either. */
  const matchesQuery = useCallback(
    (group: FacultyNameGroup) => {
      if (!query) return true;
      if (group.canonical.toLowerCase().includes(query)) return true;
      if (group.names.some((name) => name.toLowerCase().includes(query))) return true;
      return group.offerings.some(
        (offering) => offering.CODE.toLowerCase().includes(query) || offering.TITLE.toLowerCase().includes(query),
      );
    },
    [query],
  );

  const currentGroups = useMemo(
    () => groups.filter((g) => currentKeys.has(g.key) && matchesQuery(g)),
    [groups, currentKeys, matchesQuery],
  );
  const otherGroups = useMemo(
    () => groups.filter((g) => !currentKeys.has(g.key) && matchesQuery(g)),
    [groups, currentKeys, matchesQuery],
  );

  const searching = query.length > 0;
  // Everyone else stays folded away until asked for (owner: keep it simple).
  const [showAll, setShowAll] = useState(false);
  // Faculty Explorer merged in (owner): the staff directory covers faculty
  // who teach nothing this semester; search reaches them too, and they open
  // a contact card instead of a timetable.
  const [roster, setRoster] = useState<FacultyRosterEntry[]>([]);
  const [contact, setContact] = useState<FacultyProfile | null>(null);
  useEffect(() => {
    let alive = true;
    loadFacultyRoster()
      .then((r) => {
        if (alive) setRoster(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // Desktop has room for both: the full list sits open beside yours.
  const isLg = useMediaQuery("(min-width: 1024px)");
  const othersOpen = showAll || isLg;
  // Directory-only matches: in the staff directory, not in this term's report.
  const directoryHits = useMemo(() => {
    if (!query || query.length < 2 || roster.length === 0) return [];
    const inReport = new Set<string>();
    for (const g of groups) {
      if (g.erpId) inReport.add(String(g.erpId));
      for (const o of g.offerings) if (o.ERP_ID) inReport.add(String(o.ERP_ID));
    }
    return roster
      .filter((r) => !inReport.has(String(r.employeeId)) && r.name.toLowerCase().includes(query))
      .slice(0, 30);
  }, [query, roster, groups]);
  const resultCount = currentGroups.length + otherGroups.length + directoryHits.length;
  const searchGroups = useMemo(() => [...currentGroups, ...otherGroups], [currentGroups, otherGroups]);

  /** The grade-history row: avatar (vitfac image), name + courses, review pill, chevron. */
  // "In class till 11:30 · AB3-211" / "Free now" for your own faculty.
  const nowMinute = useNowMinute();
  const schedulePeriods = useMemo(() => facultySchedulePeriods(), []);
  const nowLineFor = (group: FacultyNameGroup): string | null => {
    const now = new Date(nowMinute * 60_000);
    const dayId = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][now.getDay()];
    const entries = entriesForDay(dayId, facultyGroupToAddedCourses(group), schedulePeriods);
    return facultyNowLabel(
      facultyNowStatus(
        entries.map((e) => ({ start: e.start, end: e.end, venue: e.course.venue })),
        now.getHours() * 60 + now.getMinutes(),
      ),
    );
  };

  /** The courses a faculty teaches, as a one-line subtitle: `BCSE101 · CSSE202 · +1`. */
  function courseSummary(group: FacultyNameGroup): string {
    const codes: string[] = [];
    for (const offering of group.offerings) {
      const code = String(offering.CODE ?? "").trim();
      if (code && !codes.includes(code)) codes.push(code);
    }
    if (codes.length === 0) return "No courses on the report";
    const shown = codes.slice(0, 3).join(" · ");
    const rest = codes.length - 3;
    return rest > 0 ? `${shown} · +${rest}` : shown;
  }

  const renderRow = (group: FacultyNameGroup) => {
    const empId = group.erpId || group.offerings.find((o) => o.ERP_ID)?.ERP_ID;
    const mine = currentKeys.has(group.key) ? myCoursesFor(group) : [];
    const nowLine = mine.length > 0 ? nowLineFor(group) : null;
    const inClass = nowLine?.startsWith("In class") ?? false;
    return (
      <div
        key={group.key}
        role="button"
        tabIndex={0}
        onClick={() => {
          setSelected(group.canonical);
          setSelectedErp(empId || null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelected(group.canonical);
            setSelectedErp(empId || null);
          }
        }}
        className={`${LIST_ROW} cursor-pointer`}
      >
        <FacultyAvatar
          employeeId={empId}
          name={group.canonical}
          size="sm"
          tone={currentKeys.has(group.key) ? "indigo" : "blue"}
        />
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-text-heading truncate">{group.canonical}</span>
            {empId && (
              <span className="text-xs tabular-nums font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
                #{empId}
              </span>
            )}
            <VitfacReviewPill
              employeeId={empId}
              name={group.canonical}
              onClick={(e) => {
                e.stopPropagation();
              }}
            />
          </span>
          {mine.length > 0 ? (
            <span className="mt-0.5 block truncate text-xs text-text-muted">{mine.map((c) => c.name).join(" · ")}</span>
          ) : null}
          <span className="block text-xs text-muted-foreground truncate">
            {courseSummary(group)}
            {group.names.length > 1 ? ` · ${group.names.length} spelling${group.names.length === 1 ? "" : "s"}` : ""}
          </span>
          {nowLine ? (
            <span
              className={`mt-1 block truncate font-mono text-xs font-semibold ${
                inClass ? "text-text-primary" : "text-text-secondary"
              }`}
            >
              {nowLine}
            </span>
          ) : null}
        </span>
        <ChevronRight className="h-4 w-4 text-text-muted shrink-0" />
      </div>
    );
  };

  const content = loading ? (
    <ListSkeleton rows={6} leading="dot" trailing />
  ) : groups.length === 0 ? (
    <EmptyPanel
      icon={<GraduationCap className="h-7 w-7" />}
      tone="indigo"
      title="No faculty report yet"
      description="The FFCS course list could not be loaded. Open the FFCS planner once so it saves on this device, then come back."
    />
  ) : (
    <div className="space-y-6">
      {/* Reaches every faculty, not just the hoisted section — that is the point
          of putting it above the list rather than beside one section's header. */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search any faculty by name or course"
          aria-label="Search all faculty"
          className={`${SEARCH_FIELD} pl-11`}
        />
      </div>

      {searching ? (
        <div className="space-y-3">
          <SectionHeader icon={Search} title="Results" count={resultCount} />
          {resultCount === 0 ? (
            <EmptyPanel
              icon={<Search className="h-7 w-7" />}
              title="No faculty found"
              description={`Nothing matches “${search.trim()}”. Try a full name (PARTHIBAN V) or a course code (BCSE101).`}
              action={
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
                >
                  Clear search
                </button>
              }
            />
          ) : (
            <>
              {currentGroups.length + otherGroups.length > 0 ? (
                <ListShell>
                  <ProgressiveList items={searchGroups} render={renderRow} />
                </ListShell>
              ) : null}
              {directoryHits.length > 0 ? (
                <div className="space-y-2 pt-2">
                  <p className="px-1 font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted">
                    No classes this semester
                  </p>
                  <ListShell>
                    {directoryHits.map((r) => (
                      <button
                        key={r.employeeId}
                        type="button"
                        onClick={() =>
                          setContact({
                            id: r.employeeId,
                            name: r.name,
                            designation: "",
                            imageUrl: r.imageUrl ?? "",
                            profileUrl: r.profileUrl ?? r.wpUrl ?? "",
                            email: "",
                            employeeId: r.employeeId,
                            intercom: "",
                          })
                        }
                        className={`${LIST_ROW} w-full cursor-pointer text-left`}
                      >
                        <FacultyAvatar
                          employeeId={r.employeeId}
                          name={r.name}
                          fallbackImageUrl={r.imageUrl ?? undefined}
                          size="sm"
                          tone="blue"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-text-heading">{r.name}</span>
                          <span className="block truncate text-xs text-text-muted">{r.school}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
                      </button>
                    ))}
                  </ListShell>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
          {currentGroups.length > 0 ? (
            <div className="space-y-3">
              <SectionHeader icon={GraduationCap} title="Your course faculties" count={currentGroups.length} />
              <ListShell>{currentGroups.map(renderRow)}</ListShell>
            </div>
          ) : (
            /* Nothing hoisted yet — say so instead of leaving the reader
               wondering where their own professors went. Name the two ways in:
               a synced timetable/semester, or an FFCS draft (the latter only
               when the planner's picks are being counted at all). */
            <div className="rounded-2xl border border-dashed border-border-muted p-4 text-xs leading-relaxed font-medium text-text-secondary dark:text-text-muted">
              Once your timetable and marks are synced
              {openedFromHome ? "" : " — or you add courses in the FFCS planner"} — the faculties teaching{" "}
              <span className="font-bold text-text-heading">your</span> courses will be listed here first.
            </div>
          )}

          {otherGroups.length > 0 && !othersOpen ? (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] border border-border-muted bg-surface-secondary px-4 text-sm font-semibold text-text-primary cursor-pointer hover:bg-surface-hover"
            >
              <span className="inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-text-muted" />
                {currentGroups.length > 0 ? "Browse other faculty" : "Browse all faculty"}
                <span className="font-mono text-xs text-text-muted">({otherGroups.length})</span>
              </span>
              <ChevronDown className="h-4 w-4 text-text-muted" />
            </button>
          ) : (
            <div className="space-y-3">
              <SectionHeader
                icon={Users}
                title={currentGroups.length > 0 ? "All other faculty" : "All faculty"}
                count={otherGroups.length}
                right={
                  <button
                    type="button"
                    hidden={isLg}
                    onClick={() => setShowAll(false)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-[8px] border border-border-muted px-2.5 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-primary cursor-pointer hover:bg-surface-hover"
                  >
                    Hide
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                }
              />
              {otherGroups.length === 0 ? (
                <EmptyPanel
                  variant="dashed"
                  title="Nothing else to show"
                  description="Every faculty on the report teaches one of your courses."
                />
              ) : (
                // Owner: browsing everyone should not bury your own faculty, so the
                // long list scrolls inside its own box instead of the page.
                // Owner: the box's edges have to be obvious, so it has its own
                // frame, a visible scrollbar and a note under it.
                <div>
                  <div className="max-h-[50vh] lg:max-h-[70vh] overflow-y-auto overscroll-contain rounded-[14px] border-2 border-border-ink bg-surface shadow-brutal-sm [scrollbar-width:thin]">
                    <ListShell className="!rounded-none !border-0 !shadow-none">
                      <ProgressiveList items={otherGroups} render={renderRow} />
                    </ListShell>
                  </div>
                  <p className="mt-2 px-1 font-mono text-xs text-text-muted">
                    {otherGroups.length} faculty · scroll inside the box, or search above
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      <PageShell
        onBack={onBack}
        title="Faculty"
        subtitle="Your professors, or search anyone: classes, where they are now, contact."
        actions={
          <SegmentedControl
            options={FINAL_FFCS_REPORTS.map((r) => ({ value: r.id, label: r.label }))}
            value={semesterId}
            onChange={(val) => {
              handleSemesterSwitch(val as FinalFFCSSemesterId);
            }}
          />
        }
        selectable
      >
        {content}
      </PageShell>

      {contact ? (
        <BottomSheet
          overlayId="faculty-contact"
          onClose={() => setContact(null)}
          title="Faculty contact"
          maxWidth="max-w-md"
        >
          <FacultyCard key={contact.employeeId} profile={contact} onDetailFetched={setContact} />
        </BottomSheet>
      ) : null}
      <FacultyScheduleModal
        open={selected !== null}
        onClose={() => {
          setSelected(null);
          setSelectedErp(null);
        }}
        groups={groups}
        loading={loading}
        initialFaculty={selected ?? undefined}
        initialErpId={selectedErp ?? undefined}
      />
    </>
  );
}
