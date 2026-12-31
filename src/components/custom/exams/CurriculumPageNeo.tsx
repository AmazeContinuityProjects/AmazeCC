"use client";
import { withRegisteredCourseFallback } from "@/lib/registeredCourses";

import { totalCreditsEarned } from "@/lib/credits";

import { gradeTone } from "@/lib/gradeTone";
import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  Search,
  X,
  RefreshCcw,
  ChevronRight,
  BookOpen,
  GraduationCap,
  Download,
  Loader2,
  CheckCircle2,
  Calculator,
  LayoutGrid,
  ArrowUpRight,
  ListFilter,
  Award,
  Eye,
  EyeOff,
} from "lucide-react";
import { api } from "@/lib/sync-engine";
import { runPageSync } from "@/lib/sync-engine/single-sync";
import {
  EmptyPanel,
  IconButton,
  StatTile,
  ListRowText,
  MiniBar,
  PageShell,
  SectionHeader,
  SegmentedControl,
  SubpageScreen,
  ToneBadge,
  useSubpageStack,
} from "../shared/primitives";
import SelectField from "../shared/primitives/SelectField";
import { CHIP, LIST_ROW, LIST_SHELL, SEARCH_FIELD, TILE } from "@/lib/uiTokens";
import { storage, getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import { normalizeCourse } from "@/lib/courseNormalizer";
import { buildCategoryRows, splitCurriculumRows, num, type CategoryRow } from "@/lib/curriculum";
import { readSettings, settingsAtom } from "@/store/settingsAtoms";
import { useSetAtom } from "jotai";
import { LOW_DATA_POINTS } from "@/lib/gradePrediction";
import type { CourseItem } from "@/types/data/marks";
import { useClassEstimateGrades, type CourseEstimate } from "./useClassEstimateGrades";
import { ICON_WELL } from "@/lib/uiTokens";
import { TEXT_BLOCK } from "@/lib/uiTokens";

// ── helpers & constants ──────────────────────────────────────────────
const normalizeDistributionType = (raw?: string) => {
  switch (raw?.toUpperCase()) {
    case "TH":
      return "Theory";
    case "LO":
      return "Lab Only";
    case "ETL":
      return "Embedded Theory & Lab";
    case "ELA":
      return "Embedded Lab";
    case "PJT":
      return "Project";
    case "SS":
      return "Soft Skill";
    case "OC":
      return "Online Course";
    default:
      return raw || "Other";
  }
};

// Grade badge fill: the shared brand palette plus an ink edge.
const gradeBadge = (grade?: string) => `border-border-ink ${gradeTone(grade)}`;

/**
 * VIT's 10-point scale, for the CGPA predictor's projection.
 *
 * `N` (not yet graded) is worth 0 for the projection — counting it as a 0 would
 * quietly understate the plan, but leaving it out of the denominator would
 * overstate it, so it stays in and reads as a risk.
 */
const GRADE_POINTS: Record<string, number> = {
  S: 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
  N: 0,
};

const GRADE_CHOICES = ["S", "A", "B", "C", "D", "E", "F", "N"] as const;

// ── types ────────────────────────────────────────────────────────────
interface CurriculumItem {
  basketTitle: string;
  creditsRequired: string;
  creditsEarned: string;
}

interface EffectiveGradeItem {
  basketTitle: string;
  distributionType: string;
  creditsEarned: string;
  grade: string;
  courseCode?: string;
}

interface BasketItem {
  code: string;
  name: string;
  credits: number;
  type?: string;
}

interface Basket {
  title: string;
  credits: number;
  items: BasketItem[];
}

interface CurriculumCategory {
  code: string;
  name: string;
  credits: number;
  maxCredits: number;
}

interface CategoryDetail {
  code: string;
  name: string;
  baskets: Basket[];
}

interface Creds {
  cookies: string[];
  authorizedID: string;
  csrf: string;
}

type TabView = "overview" | "catalog" | "completed" | "planner";
type CourseStatus = "completed" | "in_progress" | "remaining";

/**
 * Root first, then the four peer views.
 *
 * These are siblings, not nested levels: landing is a hub and every one of the
 * four is one hop from it, so back always returns to landing rather than
 * stepping through the list. `useSubpageStack` models a linear stack where
 * `back()` pops one entry, so the handler here calls `reset()` when it is
 * drilled in. `go` is unchanged, and `back()` still does the root-exit.
 */
const SCREENS = ["landing", "overview", "catalog", "completed", "planner"] as const;
type Screen = (typeof SCREENS)[number];

interface ViewMeta {
  id: TabView;
  label: string;
  title: string;
  desc: string;
  icon: React.ElementType;
  iconClass: string;
}

const VIEW_META: ViewMeta[] = [
  {
    id: "overview",
    label: "Baskets",
    title: "Credit Baskets",
    desc: "Category-wise earned, ongoing and remaining credits",
    icon: BookOpen,
    iconClass: "bg-secondary border-border-ink text-secondary-foreground",
  },
  {
    id: "catalog",
    label: "Catalog",
    title: "Course Catalog",
    desc: "Every course in the programme with syllabus downloads",
    icon: Search,
    iconClass: "bg-secondary border-border-ink text-secondary-foreground",
  },
  {
    id: "completed",
    label: "Completed",
    title: "Completed Courses",
    desc: "Cleared courses grouped by distribution type",
    icon: CheckCircle2,
    iconClass: "bg-success-surface border-border-ink text-success-foreground",
  },
  {
    id: "planner",
    label: "Planner",
    title: "CGPA Predictor",
    desc: "Set expected grades and see the SGPA and CGPA they produce",
    icon: Calculator,
    iconClass: "bg-secondary border-border-ink text-secondary-foreground",
  },
];

// ── design tokens ─────────────────────────────────────────────────────
// The page surfaces used to be re-declared here, verbatim copies of the shared
// tokens. They now come from one place, like every other page.

// ── main component ──────────────────────────────────────────────────
/**
 * The class-data estimate line under a planner row: the pre-fill for a course
 * whose marks are complete but which has no published grade yet.
 */
function CourseGradeEstimate({ estimate }: { estimate: CourseEstimate }) {
  if (estimate.loading)
    return <p className="px-1 -mt-1 text-xs font-medium text-text-muted">Estimating grade from class data...</p>;
  if (!estimate.grade) return null;
  return (
    <p className="px-1 -mt-1 text-xs font-medium text-text-muted">
      Estimated grade: {estimate.grade} ({estimate.mark}/100, {estimate.dataPoints} datapoints
      {estimate.dataPoints <= LOW_DATA_POINTS ? ", may be unreliable" : ""})
    </p>
  );
}

export default function CurriculumPageNeo({
  allGradesData,
  gradesData,
  marksData,
  attendance,
  handleFetchGrades,
  setActiveSubTab,
  loginToVTOP,
  initialScreen,
}: {
  allGradesData?: any;
  gradesData: any;
  marksData: any;
  attendance: any;
  handleFetchGrades: () => void;
  setActiveSubTab: (tab: string) => void;
  loginToVTOP?: () => Promise<Creds>;
  /**
   * Land drilled in rather than on the hub.
   *
   * The CGPA predictor used to be a standalone Tools page and had entry points
   * all over the app. It now lives in the `planner` screen here, so anything
   * that used to deep-link to it asks for this instead of reimplementing the
   * screen. Undefined (the normal case) still opens on the hub.
   */
  initialScreen?: Screen;
}) {
  // Marks payload for the CGPA predictor pre-fill: complete courses get an
  // estimated grade from their class statistics.
  const marksCourses: CourseItem[] = Array.isArray(marksData?.courses) ? marksData.courses : [];
  const { estimates: classEstimates } = useClassEstimateGrades(marksCourses);

  const [curricDetails, setCurricDetails] = useState<CategoryDetail[] | null>(null);
  const [curricCategories, setCurricCategories] = useState<CurriculumCategory[]>([]);
  const [curricTotal, setCurricTotal] = useState(0);
  const [pageCsrf, setPageCsrf] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | CourseStatus>("all");
  const stack = useSubpageStack<Screen>({
    screens: SCREENS,
    initial: initialScreen,
    onExit: () => setActiveSubTab("courses-simplified"),
  });
  const { screen, isRoot } = stack;
  const setScreen = stack.go;
  const [creds, setCreds] = useState<Creds | null>(null);

  // `useSubpageStack` seeds its state from `initial` exactly once, so a repeat
  // visit — the Academics hub card tapped again, or a back-and-forth between
  // the hub and this page — would reopen on whatever screen was last shown
  // rather than the one that was asked for. Re-navigating on change makes the
  // prop behave like a link target instead of a mount-time hint.
  useEffect(() => {
    if (initialScreen) stack.go(initialScreen);
    // `go` is a stable useCallback, so depending on it alone is correct here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialScreen]);
  const [isDownloadingCurriculum, setIsDownloadingCurriculum] = useState(false);
  const [downloadingSyllabus, setDownloadingSyllabus] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Expansion sets — only ever one level open per group, all collapsed by default
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [openBaskets, setOpenBaskets] = useState<Set<string>>(new Set());

  // CGPA blur state (main): persisted, single source of truth in the top bar.
  const setSettings = useSetAtom(settingsAtom);
  const [isCgpaBlurred, setIsCgpaBlurred] = useState<boolean>(() => {
    const stored = readSettings();
    if (typeof stored.CGPAHidden === "boolean") return stored.CGPAHidden;
    if (typeof stored.blurGrades === "boolean") return stored.blurGrades;
    return false;
  });

  const toggleCgpaBlur = () => {
    setIsCgpaBlurred((prev) => {
      const next = !prev;
      setSettings((prev) => ({ ...prev, CGPAHidden: next }));
      return next;
    });
  };

  // ─ Fetch Curriculum Data ─
  // Shared ingest for the silent mount fetch and the engine-backed sync below.
  // Persistence lives in the `curriculum` op; this only mirrors to state.
  const ingestCurriculum = (result: any) => {
    if (!result || result.success === false) return;
    setCurricDetails(result.details || []);
    setCurricCategories(result.categories || []);
    setCurricTotal(result.totalCredits || 0);
    if (result.pageCsrf) setPageCsrf(result.pageCsrf);
  };

  const fetchCurriculumData = async (force = false) => {
    if (!force) {
      const cached = storage.curriculum.get() as any;
      if (cached) {
        try {
          setCurricDetails(cached.details || []);
          setCurricCategories(cached.categories || []);
          setCurricTotal(cached.totalCredits || 0);
          if (cached.pageCsrf) setPageCsrf(cached.pageCsrf);
          return;
        } catch {}
      }
    }

    if (!loginToVTOP) return;
    try {
      const c = await loginToVTOP();
      setCreds(c);
      const result: any = await api("curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: c,
      });
      ingestCurriculum(result);
      if (result && result.success !== false) {
        storage.curriculum.set({
          details: result.details,
          categories: result.categories,
          totalCredits: result.totalCredits,
          pageCsrf: result.pageCsrf,
        });
      }
    } catch {}
  };

  useEffect(() => {
    void fetchCurriculumData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSync = async () => {
    setIsSyncing(true);
    try {
      // Grades first (its own reliable session via the prop), then exactly
      // this page's curriculum endpoint — each reaches 100 and closes.
      await handleFetchGrades();
      await runPageSync({
        title: "Curriculum",
        steps: [{ op: "curriculum", apply: ingestCurriculum }],
        doneLine: "Curriculum reloaded successfully",
      }).catch(() => null);
    } finally {
      setIsSyncing(false);
    }
  };

  // ─ Syllabus & Curriculum PDF downloads ─
  const withCreds = async (): Promise<Creds | null> => {
    if (creds) return creds;
    if (!loginToVTOP) return null;
    const c = await loginToVTOP();
    setCreds(c);
    return c;
  };

  const downloadSyllabus = async (courseCode: string) => {
    setDownloadingSyllabus(courseCode);
    try {
      const c = await withCreds();
      if (!c) return;
      const res = await api("curriculum/syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: {
          cookies: c.cookies,
          authorizedID: c.authorizedID,
          csrf: pageCsrf || c.csrf,
          courseCode,
        },
        parse: "raw",
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(errBody.error || `Download failed (${res.status})`);
      }
      const ct = res.headers.get("content-type") || "";
      const filename = ct.includes("zip") ? `${courseCode}_syllabus.zip` : `${courseCode}_syllabus.pdf`;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Syllabus download error:", err?.message);
    } finally {
      setDownloadingSyllabus(null);
    }
  };

  const downloadCurriculum = async () => {
    setIsDownloadingCurriculum(true);
    try {
      const c = await withCreds();
      if (!c) return;
      const res = await api("curriculum/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: {
          cookies: c.cookies,
          authorizedID: c.authorizedID,
          csrf: pageCsrf || c.csrf,
        },
        parse: "raw",
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(errBody.error || `Download failed (${res.status})`);
      }
      const ct = res.headers.get("content-type") || "";
      const filename = ct.includes("zip") ? "curriculum.zip" : "curriculum.pdf";
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Curriculum download error:", err?.message);
    } finally {
      setIsDownloadingCurriculum(false);
    }
  };

  const toggleIn = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // ─ Data Extractors (unchanged probing) ─
  const findCurriculum = (): CurriculumItem[] => {
    const sources = [
      allGradesData?.curriculum,
      allGradesData?.cgpa?.curriculum,
      allGradesData?.grades?.curriculum,
      allGradesData?.data?.curriculum,
      gradesData?.curriculum,
      gradesData?.cgpa?.curriculum,
      gradesData?.grades?.curriculum,
      gradesData?.data?.curriculum,
      marksData?.curriculum,
      marksData?.cgpa?.curriculum,
      marksData?.grades?.curriculum,
    ];
    for (const src of sources) {
      if (Array.isArray(src) && src.length > 0) return src;
    }
    return [];
  };

  const findEffectiveGrades = (): EffectiveGradeItem[] => {
    const sources = [
      allGradesData?.effectiveGrades,
      allGradesData?.cgpa?.effectiveGrades,
      allGradesData?.grades?.effectiveGrades,
      allGradesData?.data?.effectiveGrades,
      gradesData?.effectiveGrades,
      gradesData?.cgpa?.effectiveGrades,
      gradesData?.grades?.effectiveGrades,
      gradesData?.data?.effectiveGrades,
      marksData?.effectiveGrades,
      marksData?.cgpa?.effectiveGrades,
      marksData?.grades?.effectiveGrades,
    ];
    for (const src of sources) {
      if (Array.isArray(src) && src.length > 0) return src;
    }
    return [];
  };

  const curriculum = findCurriculum();
  const effectiveGrades = findEffectiveGrades().filter((eg) => !isNaN(parseFloat(eg.creditsEarned)));

  const currentCgpa = useMemo(
    () => Number(marksData?.cgpa?.cgpa || gradesData?.cgpa?.cgpa || allGradesData?.cgpa?.cgpa || 0),
    [marksData, gradesData, allGradesData],
  );

  // ─ Totals ─
  const totalRow = curriculum.find((c) => (c.basketTitle || "").toLowerCase().includes("total credits"));
  let totalRequired = totalRow ? num(totalRow.creditsRequired) : curricTotal || 160;
  let totalEarned = totalRow ? num(totalRow.creditsEarned) : 0;

  if (totalEarned === 0 && marksData?.cgpa?.creditsEarned) {
    totalEarned = totalCreditsEarned(marksData.cgpa) ?? 0;
    totalRequired = num(marksData.cgpa.creditsRequired) || curricTotal || 160;
  }
  if (totalEarned === 0 && effectiveGrades.length > 0) {
    totalEarned = effectiveGrades.reduce((acc, curr) => acc + (num(curr.creditsEarned) || 0), 0);
  }

  const safeAttendance = useMemo(() => (Array.isArray(attendance) ? attendance : []), [attendance]);

  // ─ Ongoing credits, keyed by the same category names the curriculum uses ─
  const ongoingCreditsByCategory = useMemo(() => {
    return safeAttendance.reduce<Record<string, number>>((acc, item) => {
      let category = item.category || "Uncategorized";
      const credits = num(item.credits);
      if (category === "Foundation Core - Humanities, Social Sciences and Management (LANGUAGE Basket)") {
        category = "Foreign Language";
      } else if (category === "Foundation Core - Humanities, Social Sciences and Management (GENERAL Basket)") {
        category = "HSM Elective";
      } else if (
        category === "Foundation Core - Humanities, Social Sciences and Management (EXTRA CURRICULAR Basket)"
      ) {
        category = "Extra curricular activities";
      }
      acc[category] = (acc[category] || 0) + credits;
      const hssm = "Foundation Core - Humanities, Social Sciences and Management";
      const ngcr = "Non-graded Core Requirement";
      if (category === "Foreign Language" || category === "HSM Elective") {
        acc[hssm] = (acc[hssm] || 0) + credits;
      }
      if (category === "Extra curricular activities") {
        acc[ngcr] = (acc[ngcr] || 0) + credits;
      }
      return acc;
    }, {});
  }, [safeAttendance]);

  const totalOngoing = useMemo(
    () => Object.values(ongoingCreditsByCategory).reduce((s, v) => s + v, 0),
    [ongoingCreditsByCategory],
  );

  // Electives/extras are listed separately; `main` is consumed via
  // buildCategoryRows, which re-applies the same split internally.
  const { sub: subCategories } = useMemo(() => splitCurriculumRows(curriculum), [curriculum]);

  /**
   * One row per credit category, from whichever source has data — the flat
   * all-grades `curriculum` list, or the `categories` array from the
   * /curriculum response. Logic + tests live in src/lib/curriculum.ts.
   */
  const categoryRows = useMemo<CategoryRow[]>(
    () =>
      buildCategoryRows({
        curriculum,
        categories: curricCategories,
        details: curricDetails,
        ongoingByCategory: ongoingCreditsByCategory,
      }),
    [curriculum, curricCategories, curricDetails, ongoingCreditsByCategory],
  );

  // Owner (2026-12-20): "Left" badges were wrong. Three causes: a failed or
  // not-yet-graded course counted as done, this term's courses were missed
  // when attendance had not synced yet (registration is the fallback), and
  // codes were compared with stray spaces/case.
  const codeKey = (code?: string) =>
    String(code || "")
      .toUpperCase()
      .replace(/\s+/g, "");
  const titleKey = (title?: string) =>
    "T:" +
    String(title || "")
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "");
  const completedCourseCodes = useMemo(() => {
    const set = new Set<string>();
    effectiveGrades.forEach((eg) => {
      const grade = String(eg.grade || "")
        .trim()
        .toUpperCase();
      if (grade === "F" || grade === "N" || grade === "W" || parseFloat(eg.creditsEarned) <= 0) return;
      if (eg.courseCode) set.add(codeKey(eg.courseCode));
      // VTOP's grade list carries the course title, not its code (owner:
      // courses under Completed still said "Left"). Match titles too.
      if (eg.basketTitle) set.add(titleKey(eg.basketTitle));
      const codeMatch = (eg.basketTitle || "").match(/([A-Z]{3,4}\d{3,4}[A-Z]?)/);
      if (codeMatch) set.add(codeKey(codeMatch[1]));
    });
    return set;
  }, [effectiveGrades]);

  const ongoingCourseCodes = useMemo(() => {
    const set = new Set<string>();
    withRegisteredCourseFallback(safeAttendance).forEach((a: any) => {
      if (a?.courseCode) set.add(codeKey(a.courseCode));
      if (a?.courseTitle) set.add(titleKey(a.courseTitle));
    });
    return set;
  }, [safeAttendance]);

  const statusOf = (code?: string, name?: string): CourseStatus => {
    const c = codeKey(code);
    const t = name ? titleKey(name) : "";
    if ((c && completedCourseCodes.has(c)) || (t && completedCourseCodes.has(t))) return "completed";
    if ((c && ongoingCourseCodes.has(c)) || (t && ongoingCourseCodes.has(t))) return "in_progress";
    return "remaining";
  };

  const earnedPct = Math.min((totalEarned / totalRequired) * 100, 100);
  const remainingCredits = Math.max(totalRequired - totalEarned - totalOngoing, 0);
  const expectedGraduation = remainingCredits <= 0 ? "Ready" : `${Math.max(Math.ceil(remainingCredits / 24), 1)} sem`;

  const totalCourses = useMemo(
    () =>
      (curricDetails || []).reduce(
        (sum, cat) => sum + (cat.baskets || []).reduce((s, b) => s + (b.items?.length || 0), 0),
        0,
      ),
    [curricDetails],
  );

  // ─ Catalog: one flat course list, then filter ─
  interface CatalogCourse {
    code: string;
    name: string;
    credits: number;
    status: CourseStatus;
    category: string;
    type?: string;
  }

  const catalogCourses = useMemo<CatalogCourse[]>(() => {
    // Inlined status lookup so the memo depends on the code sets directly
    const out: CatalogCourse[] = [];
    for (const cat of curricDetails || []) {
      for (const basket of cat.baskets || []) {
        for (const item of basket.items || []) {
          out.push({
            code: item.code,
            name: item.name,
            credits: num(item.credits),
            status: statusOf(item.code, item.name),
            category: cat.name,
            type: item.type,
          });
        }
      }
    }
    return out;
  }, [curricDetails, completedCourseCodes, ongoingCourseCodes]);

  const q = searchQuery.trim().toLowerCase();
  const catalogMatches = useMemo(() => {
    return catalogCourses.filter((c) => {
      if (q && !`${c.code} ${c.name} ${c.category}`.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      return true;
    });
  }, [catalogCourses, q, statusFilter]);

  // Grouped only when idle; a search returns one flat list
  const catalogGroups = useMemo(() => {
    const map = new Map<string, CatalogCourse[]>();
    for (const c of catalogMatches) {
      if (!map.has(c.category)) map.set(c.category, []);
      map.get(c.category)!.push(c);
    }
    return Array.from(map.entries());
  }, [catalogMatches]);

  // ─ Completed, grouped by distribution type ─
  const completedGroups = useMemo(() => {
    const map = new Map<string, EffectiveGradeItem[]>();
    for (const eg of effectiveGrades) {
      const key = normalizeDistributionType(eg.distributionType);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(eg);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [effectiveGrades]);

  const hasAnyData =
    curriculum.length > 0 ||
    effectiveGrades.length > 0 ||
    curricCategories.length > 0 ||
    (curricDetails?.length || 0) > 0;

  const StatusPill = ({ status }: { status: CourseStatus }) => {
    if (status === "completed") {
      return (
        <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded-md bg-success-surface text-success-foreground border border-border-ink">
          Done
        </span>
      );
    }
    if (status === "in_progress") {
      return (
        <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded-md bg-warning-surface text-warning-foreground border border-border-ink">
          Ongoing
        </span>
      );
    }
    return (
      <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded-md bg-surface-secondary text-text-muted border border-border-muted">
        Left
      </span>
    );
  };

  const SyllabusButton = ({ code }: { code: string }) => {
    if (!code || !loginToVTOP) return null;
    const busy = downloadingSyllabus === code;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void downloadSyllabus(code);
        }}
        title={`Download ${code} syllabus`}
        aria-label={`Download ${code} syllabus`}
        className="p-1.5 rounded-lg bg-surface-secondary hover:brightness-95 text-text-muted text-primary transition-colors cursor-pointer shrink-0"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      </button>
    );
  };

  // ─ BASKETS: one flat, indented tree inside a single list shell ────────
  const basketsList = (
    <div className="space-y-3">
      <SectionHeader icon={BookOpen} title="Credit baskets" count={categoryRows.length} />

      {categoryRows.length === 0 ? (
        <EmptyPanel variant="dashed" title="Credit baskets appear once grades sync from VTOP." />
      ) : (
        <div className={LIST_SHELL}>
          {categoryRows.map((cat) => {
            const key = cat.key;
            const isOpen = openGroups.has(key);
            const { required, earned, ongoing, baskets } = cat;
            const pct = required > 0 ? (earned / required) * 100 : 0;

            return (
              <React.Fragment key={key}>
                <button
                  type="button"
                  onClick={() => toggleIn(setOpenGroups, key)}
                  className={`${LIST_ROW} ${baskets.length ? "cursor-pointer" : "cursor-default"}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      pct >= 100 ? "bg-mint" : pct > 0 ? "bg-primary" : "bg-surface-tertiary "
                    }`}
                  />
                  <div className={TEXT_BLOCK}>
                    <div className="flex items-center gap-2 min-w-0">
                      {cat.code && (
                        <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground border-2 border-border-ink shrink-0">
                          {cat.code}
                        </span>
                      )}
                      <p className="font-bold text-sm text-text-heading truncate font-outfit leading-tight">
                        {cat.title}
                      </p>
                      {ongoing > 0 && (
                        <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded-md bg-warning-surface text-warning-foreground border border-border-ink shrink-0">
                          {ongoing.toFixed(0)} cr live
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted font-medium mt-0.5">
                      {earned.toFixed(1)} earned · {required.toFixed(1)} required
                    </p>
                    <div className="mt-1.5 max-w-[160px]">
                      <MiniBar pct={pct} tone={pct >= 100 ? "bg-mint" : "bg-primary"} />
                    </div>
                  </div>
                  {baskets.length > 0 && (
                    <ChevronRight
                      className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                    />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && baskets.length > 0 && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className="overflow-hidden bg-surface-secondary"
                    >
                      {baskets.map((b, bi) => {
                        const bKey = `basket:${key}:${b.title}:${bi}`;
                        const bOpen = openBaskets.has(bKey);
                        return (
                          <div key={bKey}>
                            <button
                              type="button"
                              onClick={() => toggleIn(setOpenBaskets, bKey)}
                              className="w-full flex items-center gap-2 py-2.5 pl-9 pr-4 text-left hover:bg-surface-hover transition-colors cursor-pointer"
                            >
                              <ChevronRight
                                className={`w-3.5 h-3.5 text-text-muted shrink-0 transition-transform ${
                                  bOpen ? "rotate-90" : ""
                                }`}
                              />
                              <span className="text-xs font-bold text-text-primary truncate flex-1">{b.title}</span>
                              <span className="text-xs font-bold text-text-muted shrink-0">{b.credits} cr</span>
                            </button>

                            <AnimatePresence initial={false}>
                              {bOpen && (
                                <m.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.2, ease: "easeOut" }}
                                  className="overflow-hidden"
                                >
                                  {(b.items || []).map((item) => (
                                    <div key={item.code} className="flex items-center gap-2 py-2 pl-14 pr-4">
                                      <span className="text-xs font-mono font-bold text-primary shrink-0">
                                        {item.code}
                                      </span>
                                      <span className="text-xs text-text-muted truncate flex-1">{item.name}</span>
                                      <StatusPill status={statusOf(item.code, item.name)} />
                                      <span className="text-xs font-bold text-text-muted w-8 text-right shrink-0">
                                        {num(item.credits)} cr
                                      </span>
                                      <SyllabusButton code={item.code} />
                                    </div>
                                  ))}
                                </m.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </m.div>
                  )}
                </AnimatePresence>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {subCategories.length > 0 && (
        <div className="space-y-3 pt-2">
          <SectionHeader icon={Award} title="Electives & extras" count={subCategories.length} />
          <div className={LIST_SHELL}>
            {subCategories.map((cat) => {
              const required = num(cat.creditsRequired);
              const earned = num(cat.creditsEarned);
              const pct = required > 0 ? (earned / required) * 100 : 0;
              return (
                <div key={cat.basketTitle} className={LIST_ROW}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${pct >= 100 ? "bg-mint" : "bg-primary"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-text-heading truncate font-outfit leading-tight">
                      {cat.basketTitle}
                    </p>
                    <p className="text-xs text-text-muted font-medium mt-0.5">
                      {earned.toFixed(1)} earned · {required.toFixed(1)} required
                    </p>
                  </div>
                  <span className="text-sm font-bold font-outfit text-text-heading shrink-0">{Math.round(pct)}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  // ─ CATALOG ───────────────────────────────────────────────────────────
  const catalogList = (
    <div className="space-y-3">
      <SectionHeader icon={Search} title="Course catalog" count={catalogMatches.length} />

      {/* Filter bar: search + status pills (attendance-log style) */}
      <div className="px-1 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search course code or name..."
            className={`${SEARCH_FIELD} border border-border-muted bg-secondary/25 focus:border-border-ink focus:bg-surface focus:shadow-none pl-10 pr-9 text-xs`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 hit-expand p-1 rounded-full bg-surface-tertiary dark:bg-surface-secondary text-text-secondary hover:text-text-heading cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <SegmentedControl
          options={
            [
              { value: "all", label: "All" },
              { value: "completed", label: "Done" },
              { value: "in_progress", label: "Ongoing" },
              { value: "remaining", label: "Left" },
            ] as const
          }
          value={statusFilter}
          onChange={setStatusFilter}
          grow
          scroll
        />
      </div>

      {catalogCourses.length === 0 ? (
        <EmptyPanel
          variant="dashed"
          icon={<Download className="w-7 h-7 text-text-muted mx-auto" />}
          title="Course list not downloaded yet"
          description="Fetch your programme's course list from VTOP once; it is saved on this device."
          action={
            loginToVTOP ? (
              <button
                type="button"
                onClick={() => void onSync()}
                disabled={isSyncing}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-primary px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground shadow-brutal-sm brutal-press disabled:opacity-60 cursor-pointer"
              >
                <RefreshCcw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "Downloading" : "Download from VTOP"}
              </button>
            ) : undefined
          }
        />
      ) : catalogMatches.length === 0 ? (
        <EmptyPanel
          variant="dashed"
          icon={<ListFilter className="w-7 h-7 text-text-muted mx-auto" />}
          title="No courses match this filter."
          action={
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-secondary text-xs font-bold text-text-muted hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <RefreshCcw className="w-3 h-3" />
              Reset filters
            </button>
          }
        />
      ) : q || statusFilter !== "all" ? (
        /* Searching: one flat list, never a forced-open accordion */
        <div className={LIST_SHELL}>
          {catalogMatches.map((c) => (
            <div key={`${c.category}-${c.code}`} className={LIST_ROW}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-surface-tertiary" />
              <span className="text-xs font-mono font-bold text-primary shrink-0">{c.code}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-text-heading truncate">{c.name}</p>
                <p className="text-xs text-text-muted font-medium mt-0.5 truncate">{c.category}</p>
              </div>
              <StatusPill status={c.status} />
              <span className="text-xs font-bold text-text-muted w-8 text-right shrink-0">{c.credits} cr</span>
              <SyllabusButton code={c.code} />
            </div>
          ))}
        </div>
      ) : (
        /* Idle: grouped accordions */
        <div className="space-y-2.5">
          {catalogGroups.map(([category, courses]) => {
            const key = `cat-group:${category}`;
            const isOpen = openGroups.has(key);
            const doneCount = courses.filter((c) => c.status === "completed").length;
            return (
              <div key={key} className={LIST_SHELL}>
                <button
                  type="button"
                  onClick={() => toggleIn(setOpenGroups, key)}
                  className={`${LIST_ROW} cursor-pointer`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  <p className="font-bold text-sm text-text-heading truncate font-outfit leading-tight flex-1">
                    {category}
                  </p>
                  <span className={CHIP}>
                    {doneCount}/{courses.length}
                  </span>
                  <ChevronRight
                    className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      {courses.map((c) => (
                        <div key={c.code} className={LIST_ROW}>
                          <span className="w-1.5 shrink-0" />
                          <span className="text-xs font-mono font-bold text-primary shrink-0">{c.code}</span>
                          <span className="text-xs text-text-primary truncate flex-1">{c.name}</span>
                          <StatusPill status={c.status} />
                          <span className="text-xs font-bold text-text-muted w-8 text-right shrink-0">
                            {c.credits} cr
                          </span>
                          <SyllabusButton code={c.code} />
                        </div>
                      ))}
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ─ COMPLETED ─────────────────────────────────────────────────────────
  const completedList = (
    <div className="space-y-3">
      <SectionHeader icon={CheckCircle2} title="Completed courses" count={effectiveGrades.length} />

      {completedGroups.length === 0 ? (
        <EmptyPanel variant="dashed" title="No cleared courses yet." />
      ) : (
        <div className="space-y-2.5">
          {completedGroups.map(([type, courses]) => {
            const key = `done:${type}`;
            const isOpen = openGroups.has(key);
            const credits = courses.reduce((s, c) => s + num(c.creditsEarned), 0);
            return (
              <div key={key} className={LIST_SHELL}>
                <button
                  type="button"
                  onClick={() => toggleIn(setOpenGroups, key)}
                  className={`${LIST_ROW} cursor-pointer`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-mint shrink-0" />
                  <p className="font-bold text-sm text-text-heading truncate font-outfit leading-tight flex-1">
                    {type}
                  </p>
                  <span className={CHIP}>
                    {courses.length} · {credits.toFixed(0)} cr
                  </span>
                  <ChevronRight
                    className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      {courses.map((c, i) => (
                        <div key={`${c.basketTitle}-${i}`} className={LIST_ROW}>
                          <span className="w-1.5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-text-heading truncate">{c.basketTitle}</p>
                            <p className="text-xs text-text-muted font-medium mt-0.5">
                              {num(c.creditsEarned).toFixed(1)} credits earned
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${gradeBadge(
                              c.grade,
                            )} ${isCgpaBlurred ? " select-none" : ""}`}
                          >
                            {isCgpaBlurred ? "—" : c.grade}
                          </span>
                        </div>
                      ))}
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ─ PLANNER ───────────────────────────────────────────────────────────
  const [targetCgpa, setTargetCgpaState] = useState<number>(() => {
    // Reuses the key the standalone CGPA Predictor wrote. Its stored shape was
    // `{ target, requiredSgpa }`; only `target` is load-bearing now (the
    // required average is derived), so an existing value migrates untouched and
    // `requiredSgpa` is simply ignored.
    try {
      const stored = getTypedStorageItem<any>("uni_cc_gpa_goal");
      if (stored) {
        const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
        const t = Number(parsed?.target);
        if (t > 0 && t <= 10) return t;
      }
    } catch {}
    return 8.5;
  });

  // Persisted on every change, which is why there is no Save button: the target
  // is a dial you drag while reading the numbers under it, and a Save step
  // would only add a thing to forget to press.
  const setTargetCgpa = (value: number) => {
    setTargetCgpaState(value);
    try {
      setTypedStorageItem("uni_cc_gpa_goal", { target: value });
    } catch {}
  };

  /**
   * This term's courses, with theory and lab of an embedded course summed into
   * one row. They arrive from `attendance`, which is the only source that
   * carries per-course credits for courses still being taken.
   */
  const plannerCourses = useMemo(() => {
    const map = new Map<string, { code: string; title: string; credits: number }>();
    for (const a of safeAttendance) {
      const norm = normalizeCourse(a);
      const code =
        norm.baseCode ||
        String(a.courseCode || "")
          .replace(/\((T|L)\)/g, "")
          .trim();
      const credits = norm.credits ?? num(a.credits);
      if (!code || !credits) continue;
      const existing = map.get(code);
      if (existing) existing.credits += credits;
      else map.set(code, { code, title: norm.title || a.courseTitle || code, credits });
    }
    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [safeAttendance]);

  /**
   * Expected grade per course, seeded from the real grade where the course is
   * already cleared and `A` otherwise.
   *
   * Re-seeding is additive rather than a reset: attendance arrives late and
   * re-renders while the plan is open, and a wholesale reset would throw away
   * whatever the reader had already dialled in.
   */
  const [expectedGrades, setExpectedGrades] = useState<Record<string, string>>({});
  useEffect(() => {
    setExpectedGrades((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const c of plannerCourses) {
        // A published grade or a manual choice already on the plan wins.
        if (next[c.code] && next[c.code] !== "A") continue;
        const estimate = classEstimates[c.code] ?? classEstimates[String(c.code).slice(0, 8)];
        const cleared = effectiveGrades.find((g) => String(g.courseCode || "").toUpperCase() === c.code.toUpperCase());
        // The pre-fill: a course with complete marks but no published grade
        // takes its estimated grade from the class data.
        const known =
          cleared?.grade && GRADE_POINTS[cleared.grade] !== undefined ? cleared.grade : estimate?.grade || "A";
        if (next[c.code] !== known) {
          next[c.code] = known;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [plannerCourses, effectiveGrades, classEstimates]);

  // ─ The maths ─
  const currentTotalPoints = currentCgpa * totalEarned;
  const semCredits = plannerCourses.reduce((s, c) => s + c.credits, 0);
  const semPoints = plannerCourses.reduce((s, c) => s + (GRADE_POINTS[expectedGrades[c.code]] ?? 0) * c.credits, 0);
  const predictedSgpa = semCredits > 0 ? semPoints / semCredits : 0;
  const projectedTotalPoints = currentTotalPoints + predictedSgpa * semCredits;
  const projectedCgpa = totalEarned + semCredits > 0 ? projectedTotalPoints / (totalEarned + semCredits) : currentCgpa;

  /** SGPA this term alone must average for the cumulative total to land on target. */
  const requiredSgpa = semCredits > 0 ? (targetCgpa * (totalEarned + semCredits) - currentTotalPoints) / semCredits : 0;
  const targetReachable = semCredits === 0 || requiredSgpa <= 10;

  /**
   * The planner's original question, now with the plan applied.
   *
   * Before, it divided the deficit by every credit still outstanding, which
   * included this term — so it answered "if the rest of the degree is perfect,
   * what do I need?" and ignored everything the reader had just dialled in.
   * This spends the plan first and asks the same question of what is left.
   */
  const creditsAfterTerm = Math.max(totalRequired - totalEarned - semCredits, 0);
  const requiredRemainingAverage =
    creditsAfterTerm > 0 ? Math.max(0, (targetCgpa * totalRequired - projectedTotalPoints) / creditsAfterTerm) : 0;

  const sgpaGap = predictedSgpa - requiredSgpa;
  const verdict = !targetReachable
    ? { tone: "red", surface: "bg-coral", badge: "Unreachable" }
    : sgpaGap >= 0
      ? { tone: "emerald", surface: "bg-mint", badge: "On track" }
      : { tone: "amber", surface: "bg-ochre", badge: "Short" };

  const blurGrades = isCgpaBlurred ? "crayon-hide blur-[5px] select-none" : "";

  // Owner (2026-12-20): four badge tiles repeated each other ("83.5" twice,
  // "On track" twice) and the slider's labels sat in the wrong places. One
  // answer card now, in words, with the numbers that matter.
  const TICKS = [5, 6, 7, 8, 9, 10];
  const plannerList = (
    <div className="space-y-6">
      <div className={LIST_SHELL}>
        <div className="px-4 py-3.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="cgpa-target" className="text-sm font-bold text-text-primary">
              Target CGPA at graduation
            </label>
            <span className={`font-title text-2xl font-extrabold text-hero-number tabular-nums ${blurGrades}`}>
              {targetCgpa.toFixed(2)}
            </span>
          </div>
          <input
            id="cgpa-target"
            type="range"
            min="5"
            max="10"
            step="0.05"
            value={targetCgpa}
            onChange={(e) => setTargetCgpa(parseFloat(e.target.value))}
            className="w-full accent-[var(--primary)] cursor-pointer"
          />
          {/* Evenly spaced whole numbers on a linear 5-10 track sit exactly under their values. */}
          <div className="flex justify-between font-mono text-xs font-semibold text-text-muted" aria-hidden>
            {TICKS.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-[14px] border-2 border-border-ink bg-surface p-4 shadow-brutal-sm space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-text-muted">This term</p>
          {semCredits > 0 ? <ToneBadge tone={verdict.tone}>{verdict.badge}</ToneBadge> : null}
        </div>
        {semCredits === 0 ? (
          <p className="text-sm text-text-secondary">
            Sync your attendance so this term&apos;s courses show up below, then pick the grade you expect in each.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-semibold text-text-muted">Needed for {targetCgpa.toFixed(2)}</p>
                <p className={`font-title text-3xl font-extrabold tabular-nums text-text-heading ${blurGrades}`}>
                  {targetReachable ? requiredSgpa.toFixed(2) : "> 10"}
                </p>
                <p className="text-xs text-text-muted">SGPA</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-text-muted">Your plan gives</p>
                <p className={`font-title text-3xl font-extrabold tabular-nums text-hero-number ${blurGrades}`}>
                  {predictedSgpa.toFixed(2)}
                </p>
                <p className="text-xs text-text-muted">SGPA · {semCredits.toFixed(1)} credits</p>
              </div>
            </div>
            <p className="border-t border-border-muted pt-3 text-sm leading-relaxed text-text-secondary">
              {!targetReachable ? (
                <>A {targetCgpa.toFixed(2)} needs more than a perfect 10 this term. Try a lower target.</>
              ) : (
                <>
                  CGPA goes from <strong data-private="cgpa">{currentCgpa.toFixed(2)}</strong> to{" "}
                  <strong className={blurGrades}>{projectedCgpa.toFixed(2)}</strong>
                  {sgpaGap >= 0
                    ? `, ${sgpaGap.toFixed(2)} above what you need.`
                    : `, ${Math.abs(sgpaGap).toFixed(2)} short of what you need.`}{" "}
                  {creditsAfterTerm > 0 ? (
                    <>
                      After that, average <strong className={blurGrades}>{requiredRemainingAverage.toFixed(2)}</strong>{" "}
                      over the last {creditsAfterTerm.toFixed(1)} credits (about{" "}
                      {Math.max(1, Math.ceil(creditsAfterTerm / 24))} more{" "}
                      {Math.ceil(creditsAfterTerm / 24) > 1 ? "semesters" : "semester"}).
                    </>
                  ) : (
                    <>These are your last credits for the degree.</>
                  )}
                </>
              )}
            </p>
          </>
        )}
      </div>

      {/* 3 · The plan itself: the only editable part of the section. */}
      <div className="space-y-3">
        <SectionHeader icon={ListFilter} title="Expected grades this term" count={plannerCourses.length} />
        {plannerCourses.length === 0 ? (
          <EmptyPanel
            icon={<ListFilter className="h-7 w-7" />}
            tone="indigo"
            title="No courses in progress"
            description="Sync your attendance and the courses you are taking this term show up here, each with a credit weight you can set an expected grade for."
          />
        ) : (
          <div className={LIST_SHELL}>
            {plannerCourses.map((c) => {
              const grade = expectedGrades[c.code] || "A";
              const estimate = classEstimates[c.code] ?? classEstimates[String(c.code).slice(0, 8)];
              return (
                <>
                  <div key={c.code} className={LIST_ROW}>
                    <ListRowText
                      title={c.title || c.code}
                      subtitle={`${c.code} · ${c.credits.toFixed(1)} credits`}
                      titleTooltip={c.title}
                    />
                    {/* One grade control; its label carries the points (was a badge + a clipped select). */}
                    <label className="w-[5.5rem] shrink-0">
                      <span className="sr-only">Expected grade for {c.title || c.code}</span>
                      <SelectField
                        value={grade}
                        options={GRADE_CHOICES.map((g) => ({ value: g, label: `${g} · ${GRADE_POINTS[g]}` }))}
                        onChange={(g) => setExpectedGrades((prev) => ({ ...prev, [c.code]: g }))}
                      />
                    </label>
                  </div>
                  {estimate ? <CourseGradeEstimate estimate={estimate} /> : null}
                </>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setActiveSubTab("marks-predictor")}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-primary hover:underline cursor-pointer"
      >
        Predict marks per course in the Grade predictor
        <ArrowUpRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );

  // ─ Page chrome ───────────────────────────────────────────────────────
  // Identical on the landing and on every section page: same back slot, same
  // action buttons, same title. Only the back target differs.
  const topBar = (inSubpage: boolean) => (
    <PageShell
      syncedOps={["curriculum"]}
      title={
        inSubpage
          ? screen === "overview"
            ? "Credit baskets"
            : screen === "catalog"
              ? "Course catalog"
              : screen === "completed"
                ? "Completed courses"
                : screen === "planner"
                  ? "CGPA predictor"
                  : "Degree Curriculum"
          : "Degree Curriculum"
      }
      onBack={() => (inSubpage ? stack.reset() : stack.back())}
      actions={
        <>
          <IconButton onClick={() => void onSync()} title="Sync grades & curriculum">
            <RefreshCcw className={`w-4 h-4 ${isSyncing ? "animate-spin text-primary" : ""}`} />
          </IconButton>
          <IconButton
            onClick={() => void downloadCurriculum()}
            title="Download curriculum PDF"
            disabled={isDownloadingCurriculum || !loginToVTOP}
          >
            {isDownloadingCurriculum ? (
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            ) : (
              <Download className="w-4 h-4" />
            )}
          </IconButton>
          <IconButton onClick={toggleCgpaBlur} title="Blur grades">
            {isCgpaBlurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </IconButton>
        </>
      }
    >
      {inSubpage ? (
        subpage
      ) : (
        <>
          {!hasAnyData ? (
            <EmptyPanel
              icon={<GraduationCap className="w-7 h-7" />}
              title="No curriculum data yet"
              description="Sync your grades from VTOP to see credit baskets, the course catalog and your degree planner."
              action={
                <button
                  type="button"
                  onClick={() => void onSync()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:brightness-110 text-primary-foreground text-xs font-bold transition-colors cursor-pointer"
                >
                  <RefreshCcw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  Load grades &amp; curriculum
                </button>
              }
            />
          ) : (
            landing
          )}

          {/* Inline footnote, OD-page style */}
          {hasAnyData && (
            <p className="px-1 -mt-3 text-xs leading-relaxed text-text-muted font-medium">
              Credit baskets, the catalog and your planner all read from the same VTOP sync - one download keeps every
              section current.
            </p>
          )}
        </>
      )}
    </PageShell>
  );

  // ─ Landing ───────────────────────────────────────────────────────────
  const landing = (
    <>
      <div className="summary-row grid grid-cols-2 gap-3 sm:gap-4 px-1">
        <button
          type="button"
          onClick={() => setScreen("overview")}
          className={`${TILE} h-32 sm:h-36 transition-all cursor-pointer`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-xs sm:text-xs font-bold text-text-muted truncate">Credits</span>
            <span
              className={`text-xs sm:text-xs font-bold uppercase px-2 py-0.5 rounded-md shrink-0 border ${
                earnedPct >= 100
                  ? "bg-success-surface text-success-foreground border-border-ink"
                  : "bg-secondary text-secondary-foreground border-border-ink"
              }`}
            >
              {Math.round(earnedPct)}%
            </span>
          </div>
          <div className="my-auto min-w-0">
            <span className="text-3xl sm:text-4xl font-bold font-outfit tracking-tight leading-none block text-text-heading truncate">
              {totalEarned.toFixed(1)}
            </span>
          </div>
          {/* Same footer geometry as the carousel card so both cards align */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs sm:text-xs text-text-muted font-medium truncate">
              of {totalRequired.toFixed(1)} credits
            </p>
            <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" />
          </div>
        </button>

        <StatTile
          label="CGPA"
          value={currentCgpa > 0 ? currentCgpa.toFixed(2) : "—"}
          sub={remainingCredits > 0 ? `About ${expectedGraduation} left` : "Credits complete"}
          privacyCategory="cgpa"
          className={isCgpaBlurred ? "crayon-hide" : ""}
        />
      </div>

      {/* Single slim credits bar — same px-1 inset as the cards above */}
      <div className="space-y-1.5 px-1">
        {(() => {
          const earnedPctRaw = totalRequired > 0 ? (totalEarned / totalRequired) * 100 : 0;
          const earnedWidth = Math.max(0, Math.min(earnedPctRaw, 100));
          const ongoingWidth = Math.max(
            0,
            Math.min(totalRequired > 0 ? (totalOngoing / totalRequired) * 100 : 0, 100 - earnedWidth),
          );
          return (
            <>
              <div className="flex h-4 overflow-hidden rounded-[5px] border-2 border-border-ink bg-surface-secondary">
                <div className="h-full bg-primary" style={{ width: `${earnedWidth}%` }} />
                <div className="h-full bg-sage" style={{ width: `${ongoingWidth}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[3px] border-2 border-border-ink bg-primary" />
                  {totalEarned.toFixed(1)} earned
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[3px] border-2 border-border-ink bg-sage" />
                  {totalOngoing.toFixed(1)} ongoing
                </span>
                <span className="font-mono">
                  {Math.max(0, totalRequired - totalEarned - totalOngoing).toFixed(1)} left
                </span>
              </div>
            </>
          );
        })()}
      </div>

      {/* The four views as one joined list */}
      <div className="space-y-3">
        <SectionHeader icon={LayoutGrid} title="Sections" count={VIEW_META.length} />
        <div className={LIST_SHELL}>
          {VIEW_META.map((v) => {
            const Icon = v.icon;
            const count =
              v.id === "overview"
                ? categoryRows.length
                : v.id === "catalog"
                  ? totalCourses || "Download"
                  : v.id === "completed"
                    ? effectiveGrades.length
                    : remainingCredits.toFixed(0);
            const suffix = v.id === "planner" ? "cr left" : "";
            return (
              <button key={v.id} type="button" onClick={() => setScreen(v.id)} className={`${LIST_ROW} cursor-pointer`}>
                <div className={`${ICON_WELL} ${v.iconClass}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <ListRowText title={v.title} subtitle={v.desc} />

                <span className={CHIP}>
                  {count} {suffix}
                </span>
                <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  // ─ Subpage content ───────────────────────────────────────────────────
  const subpage = (
    <SubpageScreen id={screen}>
      {screen === "overview"
        ? basketsList
        : screen === "catalog"
          ? catalogList
          : screen === "completed"
            ? completedList
            : plannerList}
    </SubpageScreen>
  );

  return topBar(!isRoot);
}
