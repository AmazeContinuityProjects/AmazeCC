import { courseCredits, semesterCredits } from "@/lib/credits";
import { assignCourseAccents, courseAccent } from "@/lib/courseColors";
import { useState, useMemo, useCallback, useEffect } from "react";
import { EmptyPanel, IconButton, OptionPicker, PageShell, SegmentedControl, StatTile } from "../shared/primitives";
import {
  LIST_ROW,
  LIST_SHELL,
  PRIMARY_BUTTON,
  SEARCH_FIELD,
  TEXT_CAPTION,
  TILE_INTERACTIVE_ROW,
  TONE_BADGE,
} from "@/lib/uiTokens";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { loadFrozenPastSemesters } from "@/lib/pastDataSync";
import { BarChart3, BookOpen, ChevronRight, History, RefreshCcw, Search, Sparkles } from "lucide-react";
import { clickable } from "@/lib/a11y";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import { normalizeCourse } from "@/lib/courseNormalizer";
import { navigateToFFCSPlanner } from "@/lib/ffcsNavigation";
import { resolveCgpa } from "@/lib/gradesEffective";
import { cumulativeGpa, semesterRows, toneForGrade } from "@/lib/gradeHistory";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { AnimatePresence } from "framer-motion";
import PastGradeSheet from "./PastGradeSheet";
import { withRegisteredCourseFallback } from "@/lib/registeredCourses";

/** The course types the list can be narrowed to. */
type CourseTypeFilter = "all" | "theory" | "lab" | "embedded";

const COURSE_TYPES: { value: CourseTypeFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "theory", label: "Theory" },
  { value: "lab", label: "Lab" },
  { value: "embedded", label: "Embedded" },
];

const ALL_SEMESTERS = "all";

/** The past semester (or "all") a course was opened from, so Back lands on it again. */
let returnToSemester: string | null = null;
const rememberSemester = (id: string | null) => {
  returnToSemester = id;
};

interface SimplifiedAcademicsPageProps {
  marksData: any;
  allGradesData?: any;
  pastSemesterData?: any;
  attendanceData?: any;
  loginToVTOP?: any;
  setActiveSubTab?: (subTab: string) => void;
  onSelectCourse?: (courseCode: string) => void;
  /** VTOP's published CGPA, used when the marks have none. */
  gradesData?: any;
  /** Open on Past semesters (old Grade History links). */
  startOnPast?: boolean;
  onSyncGrades?: () => void;
  onSyncMarks?: () => void;
  /** Pad score numbers to two decimals (main's decimalValues setting). */
  decimalValues?: boolean;
}

const getNumericValue = (value: any, fallback = 0) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
};

const isJunkOrEmpty = (val: any) => {
  if (val == null) return true;
  const s = String(val).trim().toLowerCase();
  return (
    s === "" ||
    s === "nil" ||
    s === "null" ||
    s === "undefined" ||
    s === "n/a" ||
    s === "na" ||
    s === "-" ||
    s === "--" ||
    s === "none"
  );
};

const sanitizeCourseCode = (code: any) => {
  if (isJunkOrEmpty(code)) return "";
  const cleaned = String(code)
    .replace(/\s*\([LPT]\)$/i, "")
    .trim();
  return isJunkOrEmpty(cleaned) ? "" : cleaned;
};

const sanitizeCourseTitle = (title: any, fallbackCode: string) => {
  if (isJunkOrEmpty(title)) return fallbackCode;
  return String(title).trim();
};

const getAssessmentTotals = (assessments: any[] = []) => {
  return assessments.reduce(
    (acc, asm) => {
      acc.max += getNumericValue(asm.maxMark);
      acc.scored += getNumericValue(asm.scoredMark);
      acc.weightPercent += getNumericValue(asm.weightagePercent);
      acc.weighted += getNumericValue(asm.weightageMark);
      return acc;
    },
    { max: 0, scored: 0, weightPercent: 0, weighted: 0 },
  );
};

const getCourseCredits = (course: any) => {
  const credits = getNumericValue(course?.credits, -1);
  return credits > 0 ? credits : -1;
};

/** Marks keep the digits VTOP gives; `decimalValues` pads to two decimals. */
const formatUpToTwoDecimals = (num: number, padDecimals = false): string => {
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num * 100) / 100;
  if (padDecimals) return rounded.toFixed(2);
  return Number(rounded.toFixed(2)).toString();
};

interface GrandWeightageResult {
  scored: number;
  maxWeight: number;
  percentage: number | null;
  hasAssessments: boolean;
  isEmbedded: boolean;
  displayScore: string;
  displayMax: string;
}

const calculateGrandWeightage = (course: any, decimalValues = false): GrandWeightageResult => {
  const isEmbedded = Boolean(course.theory && course.lab);
  const theoryAssessments = course.theory?.assessments || [];
  const labAssessments = course.lab?.assessments || [];
  const allAssessments = [...theoryAssessments, ...labAssessments];

  const theoryTotals = getAssessmentTotals(theoryAssessments);
  const labTotals = getAssessmentTotals(labAssessments);

  if (allAssessments.length === 0) {
    return {
      scored: 0,
      maxWeight: 0,
      percentage: null,
      hasAssessments: false,
      isEmbedded,
      displayScore: "0",
      displayMax: "0",
    };
  }

  if (isEmbedded) {
    let theoryCredits = getCourseCredits(course.theory);
    let labCredits = getCourseCredits(course.lab);

    if (theoryCredits <= 0 && labCredits <= 0) {
      theoryCredits = 3;
      labCredits = 1;
    } else if (theoryCredits <= 0) {
      theoryCredits = 3;
    } else if (labCredits <= 0) {
      labCredits = 1;
    }

    const creditsTotal = theoryCredits + labCredits;
    const scored = (theoryCredits * theoryTotals.weighted + labCredits * labTotals.weighted) / creditsTotal;
    const maxWeight =
      (theoryCredits * theoryTotals.weightPercent + labCredits * labTotals.weightPercent) / creditsTotal;

    const percentage =
      maxWeight > 0
        ? (scored / maxWeight) * 100
        : theoryTotals.max + labTotals.max > 0
          ? ((theoryTotals.scored + labTotals.scored) / (theoryTotals.max + labTotals.max)) * 100
          : null;

    return {
      scored,
      maxWeight,
      percentage,
      hasAssessments: true,
      isEmbedded: true,
      displayScore: formatUpToTwoDecimals(scored, decimalValues),
      displayMax: maxWeight > 0 ? formatUpToTwoDecimals(maxWeight, decimalValues) : "0",
    };
  }

  // Non-embedded: Theory only or Lab only
  const activeTotals = course.lab ? labTotals : theoryTotals;
  const scored = activeTotals.weighted;
  const maxWeight = activeTotals.weightPercent;
  const percentage =
    maxWeight > 0
      ? (scored / maxWeight) * 100
      : activeTotals.max > 0
        ? (activeTotals.scored / activeTotals.max) * 100
        : null;

  return {
    scored,
    maxWeight,
    percentage,
    hasAssessments: true,
    isEmbedded: false,
    displayScore: formatUpToTwoDecimals(scored, decimalValues),
    displayMax: maxWeight > 0 ? formatUpToTwoDecimals(maxWeight, decimalValues) : "0",
  };
};

/** VTOP's total for a finished course, or the marks it published on the way. */
const finishedTotal = (course: any, marks: GrandWeightageResult, decimalValues = false): string => {
  if (!isJunkOrEmpty(course.grandTotal) && Number.isFinite(Number(course.grandTotal))) {
    return `${formatUpToTwoDecimals(Number(course.grandTotal), decimalValues)} / 100`;
  }
  return marks.hasAssessments && marks.maxWeight > 0 ? `${marks.displayScore} / ${marks.displayMax}` : "";
};

const safeObjectEntries = (obj: any): Array<[string, any]> => {
  if (!obj || typeof obj !== "object") return [];
  try {
    return Object.entries(obj);
  } catch {
    return [];
  }
};

const safeObjectKeys = (obj: any): string[] => {
  if (!obj || typeof obj !== "object") return [];
  try {
    return Object.keys(obj);
  } catch {
    return [];
  }
};

const safeObjectValues = (obj: any): any[] => {
  if (!obj || typeof obj !== "object") return [];
  try {
    return Object.values(obj);
  } catch {
    return [];
  }
};

export default function SimplifiedAcademicsPageNeo({
  marksData,
  allGradesData,
  pastSemesterData,
  attendanceData,
  setActiveSubTab,
  onSelectCourse,
  gradesData,
  startOnPast = false,
  onSyncGrades,
  onSyncMarks,
  decimalValues = false,
}: SimplifiedAcademicsPageProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [term, setTerm] = useState<"current" | "past">(startOnPast || returnToSemester ? "past" : "current");
  const [pickedSemId, setPickedSemId] = useState<string>(returnToSemester ?? ALL_SEMESTERS);
  useEffect(() => rememberSemester(null), []);

  // ── GROUP CURRENT SEMESTER COURSES WITH STRICT SANITIZATION ──
  const currentCourses = useMemo(() => {
    const map = new Map<string, any>();

    // 1. Load from marksData
    if (marksData?.courses && Array.isArray(marksData.courses)) {
      marksData.courses.forEach((c: any) => {
        if (!c || typeof c !== "object") return;
        const rawCode = sanitizeCourseCode(c.courseCode || c.code);
        const rawTitle = String(c.courseTitle || c.title || "").trim();
        const classNbr = String(c.classNumber || c.classNbr || c.crn || "").trim();

        // Reject if both code and title are junk/empty
        if (!rawCode && isJunkOrEmpty(rawTitle)) return;
        if (isJunkOrEmpty(rawCode) && isJunkOrEmpty(classNbr)) return;

        const baseCode = rawCode || sanitizeCourseCode(rawTitle) || sanitizeCourseCode(classNbr);
        if (!baseCode) return;

        const courseTitle = sanitizeCourseTitle(rawTitle, baseCode);
        const isLab = c.courseType?.toLowerCase().includes("lab") || c.slot?.toLowerCase().startsWith("l");

        if (!map.has(baseCode)) {
          map.set(baseCode, {
            courseCode: baseCode,
            courseTitle,
            credits: Number(c.credits) || 0,
            theory: !isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
            lab: isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
            isCurrent: true,
          });
        } else {
          const existing = map.get(baseCode);
          if (isLab) existing.lab = { ...c, courseCode: baseCode, courseTitle };
          else existing.theory = { ...c, courseCode: baseCode, courseTitle };
          if (c.credits) existing.credits = Number(c.credits) || existing.credits;
          if (existing.courseTitle === baseCode && !isJunkOrEmpty(rawTitle)) {
            existing.courseTitle = courseTitle;
          }
        }
      });
    }

    // 2. Supplement from attendanceData. Before VTOP publishes the first
    //    attendance of a new semester, the FFCS registered courses stand in.
    const attendanceRows = withRegisteredCourseFallback(attendanceData?.attendance);
    if (attendanceRows.length > 0) {
      attendanceRows.forEach((att: any) => {
        if (!att || typeof att !== "object") return;
        let rawCode = sanitizeCourseCode(att.courseCode || att.code);
        if (rawCode && rawCode.includes(" ")) rawCode = rawCode.split(" ")[0];
        const rawTitle = String(att.courseTitle || att.title || "").trim();
        const classNbr = String(att.classNumber || att.classNbr || att.crn || "").trim();

        if (!rawCode && isJunkOrEmpty(rawTitle)) return;
        if (isJunkOrEmpty(rawCode) && isJunkOrEmpty(classNbr)) return;

        const baseCode = rawCode || sanitizeCourseCode(rawTitle) || sanitizeCourseCode(classNbr);
        if (!baseCode) return;

        const courseTitle = sanitizeCourseTitle(rawTitle, baseCode);
        const isLab = att.courseType?.toLowerCase().includes("lab") || att.slotName?.toLowerCase().startsWith("l");

        if (!map.has(baseCode)) {
          map.set(baseCode, {
            courseCode: baseCode,
            courseTitle,
            credits: Number(att.credits) || 0,
            theory: !isLab ? { ...att, courseCode: baseCode, courseTitle } : null,
            lab: isLab ? { ...att, courseCode: baseCode, courseTitle } : null,
            isCurrent: true,
          });
        } else {
          const existing = map.get(baseCode);
          if (isLab) existing.lab = { ...(existing.lab || {}), ...att, courseCode: baseCode, courseTitle };
          else existing.theory = { ...(existing.theory || {}), ...att, courseCode: baseCode, courseTitle };
          if (att.credits) existing.credits = Number(att.credits) || existing.credits;
          if (existing.courseTitle === baseCode && !isJunkOrEmpty(rawTitle)) {
            existing.courseTitle = courseTitle;
          }
        }
      });
    }

    return Array.from(map.values()).filter((c) => {
      return !isJunkOrEmpty(c.courseCode) && !isJunkOrEmpty(c.courseTitle) && Boolean(c.theory || c.lab);
    });
  }, [marksData, attendanceData]);

  // ── RESOLVE ALL-GRADES AND PAST SEMESTERS DATA (PROPS + LOCALSTORAGE FALLBACK) ──
  const resolvedAllGradesData = useMemo(() => {
    if (allGradesData && typeof allGradesData === "object" && allGradesData.grades) return allGradesData;
    if (typeof window !== "undefined") {
      try {
        const stored =
          getTypedStorageItem<any>("allGrades") ||
          getTypedStorageItem<any>("allgradesdata") ||
          getTypedStorageItem<any>("allGradesData");
        if (stored) {
          const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
          if (parsed && typeof parsed === "object") return parsed;
        }
      } catch {}
    }
    return allGradesData && typeof allGradesData === "object" ? allGradesData : null;
  }, [allGradesData]);

  const resolvedPastSemesterData = useMemo(() => {
    if (pastSemesterData && typeof pastSemesterData === "object" && safeObjectKeys(pastSemesterData).length > 0) {
      return { ...loadFrozenPastSemesters(resolvedAllGradesData), ...pastSemesterData };
    }
    if (typeof window !== "undefined") {
      try {
        const loaded = loadFrozenPastSemesters(resolvedAllGradesData);
        if (loaded && typeof loaded === "object" && safeObjectKeys(loaded).length > 0) return loaded;
      } catch {}
    }
    return pastSemesterData && typeof pastSemesterData === "object" ? pastSemesterData : {};
  }, [pastSemesterData, resolvedAllGradesData]);

  // ── GROUP PAST SEMESTERS WITH COMPREHENSIVE EXTRACTION & SANITIZATION ──
  const pastSemesters = useMemo(() => {
    const list: Array<{
      semesterId: string;
      semesterName: string;
      gpa?: string;
      courses: any[];
    }> = [];

    const currentSemId = attendanceData?.semester;

    // A selected VTOP semester can already have partial results. Keep all
    // its marks/attendance courses when adding it to the past-results view.
    const semesterData = { ...resolvedPastSemesterData };
    const currentResults = resolvedAllGradesData?.grades?.[currentSemId];
    const currentHasResults =
      Array.isArray(currentResults?.grades) &&
      currentResults.grades.some((c: any) => !isJunkOrEmpty(c?.grade || c?.courseGrade));
    if (currentSemId && currentHasResults) {
      semesterData[currentSemId] = {
        ...semesterData[currentSemId],
        marks: {
          courses: [...(semesterData[currentSemId]?.marks?.courses ?? []), ...(marksData?.courses ?? [])],
        },
        attendance: {
          attendance: [
            ...(semesterData[currentSemId]?.attendance?.attendance ?? []),
            ...(attendanceData?.attendance ?? []),
          ],
        },
      };
    }

    // 1. Saved courses, including those whose grades are not released yet.
    if (semesterData && typeof semesterData === "object") {
      safeObjectKeys(semesterData).forEach((semId) => {
        if (
          !semId ||
          (semId === currentSemId && !currentHasResults) ||
          semId === "Current" ||
          semId === "curriculum" ||
          semId === "effectiveGrades"
        )
          return;
        const semObj = semesterData[semId];
        if (!semObj || typeof semObj !== "object") return;
        const semMap = new Map<string, any>();

        if (semObj?.marks?.courses && Array.isArray(semObj.marks.courses)) {
          semObj.marks.courses.forEach((c: any) => {
            if (!c || typeof c !== "object") return;
            const rawCode = sanitizeCourseCode(c.courseCode || c.code);
            const rawTitle = String(c.courseTitle || c.title || "").trim();
            if (!rawCode && isJunkOrEmpty(rawTitle)) return;
            const baseCode = rawCode || sanitizeCourseCode(rawTitle);
            if (!baseCode) return;

            const courseTitle = sanitizeCourseTitle(rawTitle, baseCode);
            const isLab = c.courseType?.toLowerCase().includes("lab") || c.slot?.toLowerCase().startsWith("l");

            if (!semMap.has(baseCode)) {
              semMap.set(baseCode, {
                courseCode: baseCode,
                courseTitle,
                credits: Number(c.credits) || 0,
                theory: !isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
                lab: isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
                grade: c.grade || c.courseGrade,
                isCurrent: false,
              });
            } else {
              const existing = semMap.get(baseCode);
              if (isLab) existing.lab = { ...c, courseCode: baseCode, courseTitle };
              else existing.theory = { ...c, courseCode: baseCode, courseTitle };
              if (c.grade || c.courseGrade) existing.grade = c.grade || c.courseGrade;
            }
          });
        }

        if (semObj?.attendance?.attendance && Array.isArray(semObj.attendance.attendance)) {
          semObj.attendance.attendance.forEach((c: any) => {
            if (!c || typeof c !== "object") return;
            let rawCode = sanitizeCourseCode(c.courseCode || c.code);
            if (rawCode && rawCode.includes(" ")) rawCode = rawCode.split(" ")[0];
            const rawTitle = String(c.courseTitle || c.title || "").trim();
            if (!rawCode && isJunkOrEmpty(rawTitle)) return;
            const baseCode = rawCode || sanitizeCourseCode(rawTitle);
            if (!baseCode) return;

            const courseTitle = sanitizeCourseTitle(rawTitle, baseCode);
            const isLab =
              c.courseType?.toLowerCase().includes("lab") ||
              c.slot?.toLowerCase().startsWith("l") ||
              c.slotName?.toLowerCase().startsWith("l");

            if (!semMap.has(baseCode)) {
              semMap.set(baseCode, {
                courseCode: baseCode,
                courseTitle,
                credits: Number(c.credits) || 0,
                theory: !isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
                lab: isLab ? { ...c, courseCode: baseCode, courseTitle } : null,
                grade: c.grade || c.courseGrade,
                isCurrent: false,
              });
            } else {
              const existing = semMap.get(baseCode);
              if (isLab) existing.lab = { ...(existing.lab || {}), ...c, courseCode: baseCode, courseTitle };
              else existing.theory = { ...(existing.theory || {}), ...c, courseCode: baseCode, courseTitle };
              if (c.grade || c.courseGrade) existing.grade = c.grade || c.courseGrade;
            }
          });
        }

        const validCourses = Array.from(semMap.values()).filter(
          (c) => !isJunkOrEmpty(c.courseCode) && !isJunkOrEmpty(c.courseTitle) && Boolean(c.theory || c.lab),
        );

        if (validCourses.length > 0) {
          list.push({
            semesterId: semId,
            semesterName: formatSemesterName(semId),
            gpa: resolvedAllGradesData?.gpaHistory?.[semId] || resolvedAllGradesData?.grades?.[semId]?.gpa || undefined,
            courses: validCourses,
          });
        }
      });
    }

    // 2. Published grades: they fill in the semesters above (the saved marks
    //    have no final grade) and add the ones that have no saved marks.
    if (resolvedAllGradesData?.grades) {
      const gradesObj = resolvedAllGradesData.grades;
      const semEntries: Array<[string, any]> = Array.isArray(gradesObj)
        ? gradesObj.map((s: any, idx: number) => [s?.semesterSubId || s?.semesterId || s?.semSubId || `sem_${idx}`, s])
        : safeObjectEntries(gradesObj);

      semEntries.forEach(([semId, semVal]) => {
        if (!semId || semId === "Current" || semId === "curriculum" || semId === "effectiveGrades" || !semVal) return;

        let items: any[] = [];
        if (Array.isArray(semVal)) {
          items = semVal;
        } else if (semVal && typeof semVal === "object") {
          if (Array.isArray(semVal.grades)) items = semVal.grades;
          else if (Array.isArray(semVal.courseGrades)) items = semVal.courseGrades;
          else if (Array.isArray(semVal.courses)) items = semVal.courses;
          else {
            items = safeObjectValues(semVal).filter(
              (v) => v && typeof v === "object" && (v.courseCode || v.code || v.courseTitle || v.title),
            );
          }
        }

        // The semester still selected in VTOP is finished once its grades are out.
        if (semId === currentSemId && !items.some((c) => !isJunkOrEmpty(c?.grade || c?.courseGrade))) return;

        if (items.length > 0) {
          const saved = list.find((s) => s.semesterId === semId);
          const semMap = new Map<string, any>((saved?.courses ?? []).map((c) => [c.courseCode, { ...c }]));
          items.forEach((c: any) => {
            if (!c || typeof c !== "object") return;
            const code = sanitizeCourseCode(c.courseCode || c.code);
            const title = String(c.courseTitle || c.title || c.courseName || "").trim();
            if (!code && isJunkOrEmpty(title)) return;
            const cleanCode = code || sanitizeCourseCode(title);
            if (!cleanCode) return;

            const courseTitle = sanitizeCourseTitle(title, cleanCode);

            if (!semMap.has(cleanCode)) {
              semMap.set(cleanCode, {
                courseCode: cleanCode,
                courseTitle,
                credits: Number(c.creditsEarned || c.credits) || 0,
                grade: c.grade || c.courseGrade,
                grandTotal: c.grandTotal,
                range: c.range,
                theory: {
                  courseType: c.courseType || "Theory",
                  courseCode: cleanCode,
                  courseTitle,
                  grade: c.grade || c.courseGrade,
                },
                lab: null,
                isCurrent: false,
              });
            } else {
              const existing = semMap.get(cleanCode);
              if (c.grade || c.courseGrade) existing.grade = c.grade || c.courseGrade;
              existing.grandTotal = c.grandTotal;
              existing.range = c.range;
            }
          });

          const validCourses = Array.from(semMap.values()).filter(
            (c) => !isJunkOrEmpty(c.courseCode) && !isJunkOrEmpty(c.courseTitle) && Boolean(c.theory || c.lab),
          );

          if (saved) {
            saved.courses = validCourses;
          } else if (validCourses.length > 0) {
            list.push({
              semesterId: semId,
              semesterName: formatSemesterName(semId),
              gpa: semVal?.gpa || resolvedAllGradesData?.gpaHistory?.[semId] || undefined,
              courses: validCourses,
            });
          }
        }
      });
    }

    // Sort past semesters chronologically (most recent first)
    return list.sort((a, b) => b.semesterId.localeCompare(a.semesterId));
  }, [resolvedPastSemesterData, resolvedAllGradesData, attendanceData, marksData]);

  // ── FILTER COURSES ──
  const filterCourseList = useCallback(
    (courses: any[]) => {
      return courses.filter((c) => {
        const title = (c.courseTitle || "").toLowerCase();
        const code = (c.courseCode || "").toLowerCase();
        const query = searchTerm.toLowerCase().trim();

        if (query && !title.includes(query) && !code.includes(query)) {
          return false;
        }

        // The type chips are only on screen for this semester.
        if (!c.isCurrent) return true;

        const isEmbedded = c.theory && c.lab;
        const isLabOnly = !c.theory && c.lab;
        const isTheoryOnly = c.theory && !c.lab;

        if (selectedType === "theory" && !isTheoryOnly) return false;
        if (selectedType === "lab" && !isLabOnly) return false;
        if (selectedType === "embedded" && !isEmbedded) return false;

        return true;
      });
    },
    [searchTerm, selectedType],
  );

  const filteredCurrentCourses = useMemo(() => filterCourseList(currentCourses), [filterCourseList, currentCourses]);
  // One distinct colour per course this semester (same as Home's stripes).
  useMemo(() => assignCourseAccents(currentCourses.map((c: any) => c.courseCode)), [currentCourses]);
  const showingRegisteredCourses = currentCourses.some((c) => c.theory?.registeredOnly || c.lab?.registeredOnly);

  const pastSemester = pastSemesters.find((s) => s.semesterId === pickedSemId);
  // The picker already names the semester, so its bar can say what it was worth.
  const pastCredits = pastSemester
    ? semesterCredits(
        pastSemester.courses,
        resolvedPastSemesterData?.[pastSemester.semesterId]?.attendance?.attendance,
        Array.isArray(gradesData?.effectiveGrades) ? gradesData.effectiveGrades : [],
      )
    : null;
  const shownSemesters = (pastSemester ? [pastSemester] : pastSemesters)
    .map((s) => ({ ...s, courses: filterCourseList(s.courses) }))
    .filter((s) => s.courses.length > 0);

  // VTOP's own CGPA when it published one, otherwise worked out from the grades.
  const cgpa = useMemo(() => {
    const required = Number(marksData?.cgpa?.creditsRequired ?? 0);
    const r = resolveCgpa(marksData?.cgpa, gradesData);
    if (r.cgpa) return { value: Number(r.cgpa), earned: Number(r.creditsEarned ?? 0), required, source: r.source };
    const f = cumulativeGpa(semesterRows(resolvedAllGradesData?.grades), marksData?.cgpa);
    return { value: f.value, earned: f.creditsEarned, required, source: f.source };
  }, [marksData, gradesData, resolvedAllGradesData]);
  const best = pastSemesters.reduce<(typeof pastSemesters)[number] | undefined>(
    (top, s) => (Number(s.gpa) > Number(top?.gpa ?? 0) ? s : top),
    undefined,
  );

  const handleCourseClick = (courseCode: string) => {
    rememberSemester(term === "past" ? (pastSemester?.semesterId ?? ALL_SEMESTERS) : null);
    const cleanCode = courseCode.replace(/\([LPT]\)$/i, "").trim();
    if (onSelectCourse) {
      onSelectCourse(cleanCode);
    } else if (setActiveSubTab) {
      try {
        setTypedStorageItem("course_dashboard_target", cleanCode);
        setTypedStorageItem("course_dashboard_tab", "auto");
      } catch {}
      setActiveSubTab("course-dashboard");
    }
  };

  // ── ONE FINISHED COURSE: the Grade predictor's row and sheet ──
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [openGrade, setOpenGrade] = useState<{ course: any; semester: string } | null>(null);

  const renderPastRow = (course: any, semester: string) => {
    const hasGrade = !isJunkOrEmpty(course.grade) && String(course.grade).trim().toUpperCase() !== "N";
    const total = finishedTotal(course, calculateGrandWeightage(course, decimalValues), decimalValues);
    const credits = courseCredits(course, null);
    const type = course.theory && course.lab ? "ETL" : course.lab ? "LO" : "TH";
    return (
      <button
        key={course.courseCode}
        type="button"
        onClick={() =>
          isPhone && hasGrade ? setOpenGrade({ course, semester }) : handleCourseClick(course.courseCode)
        }
        className={`${LIST_ROW} cursor-pointer`}
      >
        <span
          data-private="marks"
          aria-label={hasGrade ? `Grade ${course.grade}` : "Grade not released"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border font-outfit text-sm font-black ${
            hasGrade ? (TONE_BADGE[toneForGrade(course.grade)] ?? TONE_BADGE.zinc) : "border-border-ink bg-obsidian"
          }`}
        >
          {hasGrade ? course.grade : <span className="sr-only">Grade not released</span>}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="line-clamp-2 font-outfit text-sm font-bold leading-tight text-text-heading">
            {course.courseTitle}
          </span>
          <span className="mt-0.5 block truncate text-xs font-medium text-text-muted">
            {[course.courseCode, type, credits > 0 ? `${credits} cr` : ""].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span
          data-private="marks"
          className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-text-heading"
        >
          {total}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
      </button>
    );
  };

  // ── RENDER INDIVIDUAL COURSE PILL ──
  const renderCoursePill = (course: any) => {
    const isEmbedded = Boolean(course.theory && course.lab);
    const main = course.theory || course.lab;
    const norm = normalizeCourse(main || course);
    const displayCode = norm.baseCode || norm.code || course.courseCode;
    const displayTitle = norm.title || course.courseTitle;

    const credits = courseCredits(course, course.isCurrent ? attendanceData?.attendance : null);
    const grandWeightage = calculateGrandWeightage(course, decimalValues);

    return (
      <div
        key={course.courseCode}
        {...clickable(() => handleCourseClick(course.courseCode))}
        className={`${LIST_ROW} relative group cursor-pointer select-none border-b-2 last:border-b-0`}
        // Divider in the course's own colour, muted (owner: use the side
        // stripe's colour for the bottom border instead of one grey line).
        style={{ borderBottomColor: `color-mix(in oklab, ${courseAccent(course.courseCode)} 55%, transparent)` }}
      >
        {/* Course colour stripe, same colour as on Home (courseAccent). */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: courseAccent(course.courseCode) }}
        />
        {/* Calm row (owner: rows were cluttered; StudentCC-style): the name,
            one quiet line (code · type · credits), the score with its
            percentage, and a thin progress bar. No badge boxes. */}
        <div className="min-w-0 flex-1 pl-1.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="line-clamp-2 font-outfit text-base font-bold leading-snug text-text-heading">
                {displayTitle}
              </p>
              <p
                className="mt-0.5 truncate font-mono text-xs text-text-muted"
                title={isEmbedded ? "Embedded theory and lab" : course.lab ? "Lab only" : "Theory"}
              >
                {[
                  displayCode,
                  // Short forms students know from VTOP (team review: "TH or
                  // ETL", "4 cr instead of 4 credits"); the full word is in the title.
                  isEmbedded ? "ETL" : course.lab ? "LO" : "TH",
                  credits > 0 ? `${credits} cr` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 items-start gap-1 text-right">
              {grandWeightage.hasAssessments ? (
                <div>
                  <p
                    data-private="marks"
                    className="whitespace-nowrap font-display text-lg font-bold leading-none tabular-nums text-text-heading"
                  >
                    {grandWeightage.maxWeight > 0
                      ? `${grandWeightage.displayScore} / ${grandWeightage.displayMax}`
                      : `${grandWeightage.displayScore}`}
                  </p>
                  {grandWeightage.percentage !== null && grandWeightage.maxWeight !== 100 ? (
                    <p data-private="marks" className="mt-1 text-xs text-text-muted tabular-nums">
                      {formatUpToTwoDecimals(grandWeightage.percentage, decimalValues)}%
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="whitespace-nowrap pt-0.5 text-xs text-text-muted">No marks yet</p>
              )}
              <ChevronRight className="mt-0.5 h-4 w-4 text-text-muted" aria-hidden />
            </div>
          </div>
          {grandWeightage.hasAssessments && grandWeightage.percentage !== null ? (
            // Thin bar with a visible track, filled in the course colour
            // (teammate review: the track was barely visible).
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full border border-border-muted bg-surface-tertiary"
              aria-hidden
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, grandWeightage.percentage))}%`,
                  backgroundColor: courseAccent(course.courseCode),
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  const onSync = term === "past" ? onSyncGrades : onSyncMarks;
  const shownCount =
    term === "past" ? shownSemesters.reduce((n, s) => n + s.courses.length, 0) : filteredCurrentCourses.length;

  return (
    <PageShell
      syncedOps={term === "past" ? ["all-grades"] : ["attendanceMarks"]}
      title="My Courses & Marks"
      layout="title-inline"
      subtitle={`${shownCount} ${shownCount === 1 ? "course" : "courses"}`}
      actions={
        onSync ? (
          <IconButton onClick={onSync} title={term === "past" ? "Sync grades" : "Sync marks"}>
            <RefreshCcw className="h-4 w-4" />
          </IconButton>
        ) : null
      }
    >
      {/* ── SEARCH & FILTER STRIP ── */}
      <div className="space-y-4">
        <SegmentedControl
          grow
          options={[
            { value: "current", label: "This semester" },
            { value: "past", label: "Past semesters" },
          ]}
          value={term}
          onChange={setTerm}
        />

        {term === "past" && pastSemester ? (
          <div className="flex items-baseline justify-between gap-3 rounded-[14px] border border-border-ink bg-surface px-4 py-3 shadow-brutal-sm">
            <p className="text-sm text-text-muted">
              <span data-private="cgpa" className="mr-1 font-display text-base font-bold tabular-nums text-hero">
                {Number(pastSemester.gpa) > 0 ? Number(pastSemester.gpa).toFixed(2) : "—"}
              </span>{" "}
              GPA
            </p>
            <p className="shrink-0 text-sm text-text-muted">
              {pastCredits ? `${pastCredits} ${pastCredits === 1 ? "credit" : "credits"}` : pastSemester.semesterName}
            </p>
          </div>
        ) : term === "past" && pastSemesters.length > 0 ? (
          <div className="summary-row grid grid-cols-2 gap-3">
            <StatTile
              label="CGPA"
              value={cgpa.value > 0 ? cgpa.value.toFixed(2) : "—"}
              badge={cgpa.required > 0 ? `${cgpa.earned.toFixed(0)}/${cgpa.required.toFixed(0)} cr` : undefined}
              sub={
                cgpa.source === "marks" || cgpa.source === "grades"
                  ? "From VTOP"
                  : cgpa.source === "derived"
                    ? "Worked out here"
                    : "Average of semesters"
              }
              inlineSub
              privacyCategory="cgpa"
            />
            <StatTile
              label="Best GPA"
              value={Number(best?.gpa) > 0 ? Number(best?.gpa).toFixed(2) : "—"}
              sub={best?.semesterName}
              inlineSub
              privacyCategory="cgpa"
            />
          </div>
        ) : null}

        {/* Search, with the one filter this tab has beside it. The cards' hard shadow eats
            into the gap, so this row sits a little lower under them. */}
        <div className={`flex items-center gap-2 ${term === "past" ? "pt-1" : ""}`.trim()}>
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search courses"
              aria-label="Search your courses"
              className={`${SEARCH_FIELD} border border-border-muted bg-secondary/25 focus:border-border-ink focus:bg-surface focus:shadow-none pl-9 pr-4 text-xs sm:text-sm`}
            />
          </div>
          {term === "current" ? (
            <OptionPicker
              className="w-32 shrink-0"
              aria-label="Course type"
              searchable={false}
              options={COURSE_TYPES}
              value={selectedType}
              onChange={(type) => setSelectedType(type as CourseTypeFilter)}
            />
          ) : pastSemesters.length > 1 ? (
            <OptionPicker
              className="w-40 shrink-0"
              aria-label="Semester"
              searchable={false}
              options={[
                { value: ALL_SEMESTERS, label: "All semesters" },
                ...pastSemesters.map((s) => ({ value: s.semesterId, label: s.semesterName })),
              ]}
              value={pastSemester?.semesterId ?? ALL_SEMESTERS}
              onChange={setPickedSemId}
            />
          ) : null}
        </div>
      </div>

      {/* ── CURRENT SEMESTER COURSES PILLS LIST ── */}
      <div className="space-y-2">
        {term === "current" && showingRegisteredCourses && (
          <p className={TEXT_CAPTION}>
            From your FFCS timetable. Marks and attendance show here when VTOP publishes them.
          </p>
        )}
        {term === "past" ? (
          shownSemesters.length > 0 ? (
            <div className="space-y-5">
              {shownSemesters.map((s) => (
                <section key={s.semesterId} className="space-y-2" aria-label={s.semesterName}>
                  {/* One semester: the bar above already names it. */}
                  {pastSemester ? null : (
                    <div className="flex items-baseline justify-between gap-3 px-1">
                      <h2 className="font-outfit text-sm font-bold text-text-heading">{s.semesterName}</h2>
                      {Number(s.gpa) > 0 ? (
                        <p data-private="cgpa" className="text-xs font-semibold text-text-muted tabular-nums">
                          GPA {s.gpa}
                        </p>
                      ) : null}
                    </div>
                  )}
                  <div className={LIST_SHELL}>{s.courses.map((c) => renderPastRow(c, s.semesterName))}</div>
                </section>
              ))}
            </div>
          ) : (
            <EmptyPanel
              variant="dashed"
              icon={<History className="w-8 h-8 text-text-muted mx-auto" />}
              title={pastSemesters.length > 0 ? "No courses match your search." : "No past semesters here yet"}
              description={
                pastSemesters.length > 0 ? undefined : "They show here after a sync, once you have finished a semester."
              }
              action={
                pastSemesters.length === 0 && onSyncGrades ? (
                  <button type="button" onClick={onSyncGrades} className={PRIMARY_BUTTON}>
                    <RefreshCcw className="h-4 w-4" />
                    Sync grades
                  </button>
                ) : undefined
              }
            />
          )
        ) : currentCourses.length === 0 ? (
          <EmptyPanel
            variant="dashed"
            icon={<BookOpen className="w-8 h-8 text-text-muted mx-auto" />}
            title="Classes not published yet"
            description="Your courses show here when VTOP publishes attendance. To see them now, add your registered courses to the FFCS planner."
            action={
              <button type="button" onClick={navigateToFFCSPlanner} className={PRIMARY_BUTTON}>
                <BookOpen className="w-4 h-4" />
                <span>Open FFCS Planner</span>
              </button>
            }
          />
        ) : filteredCurrentCourses.length > 0 ? (
          <div className={`${LIST_SHELL} divide-y-0`}>{filteredCurrentCourses.map(renderCoursePill)}</div>
        ) : (
          <EmptyPanel
            variant="dashed"
            icon={<BookOpen className="w-8 h-8 text-text-muted mx-auto" />}
            title="No courses found matching your search."
          />
        )}
      </div>

      {/* ── ACADEMIC EXPLORER NAVIGATION CARDS (CURRICULUM, GRADE INSIGHTS, GRADE PREDICTOR) ── */}
      <div className="pt-3 border-t border-border-ink space-y-2.5">
        {/* Marks Predictor Featured Hero Card */}
        <button
          onClick={() => setActiveSubTab?.("marks-predictor")}
          className="w-full p-4 rounded-[14px] border border-border-ink shadow-2xs hover:shadow-xs flex items-center justify-between gap-3 group transition-all duration-200 cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              {/* Wraps instead of truncating: the NEW badge was clipped to "NEI". */}
              <p className="text-xs sm:text-sm font-bold font-outfit text-text-heading flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Grade predictor</span>
                <span className="shrink-0 px-1.5 rounded-md bg-primary text-primary-foreground text-xs font-bold uppercase">
                  New
                </span>
              </p>
              <p className="text-xs text-text-muted line-clamp-2">
                Simulate what-if scores, calculate points lost & solve FAT targets
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-bold text-primary font-outfit group-hover:translate-x-0.5 transition-transform shrink-0">
            <span>Open</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Degree Curriculum Card */}
          <button
            onClick={() => setActiveSubTab?.("curriculum")}
            className={`${TILE_INTERACTIVE_ROW} w-full p-4 hover:border-border-ink dark:hover:border-border-ink group duration-200`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-secondary border border-border-ink text-secondary-foreground flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold font-outfit text-text-heading truncate">Degree Curriculum</p>
                <p className="text-xs text-text-muted truncate">Program credits, baskets & distribution</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-primary font-outfit group-hover:translate-x-0.5 transition-transform shrink-0">
              <span>Curriculum</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          {/* Past semesters only: this semester has nothing to compare yet. */}
          {term === "past" && pastSemesters.length > 0 ? (
            <button
              onClick={() => setActiveSubTab?.("grade-insights")}
              className={`${TILE_INTERACTIVE_ROW} w-full p-4 hover:border-border-ink dark:hover:border-border-ink group duration-200`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-secondary border border-border-ink text-secondary-foreground flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold font-outfit text-text-heading truncate">Grade insights</p>
                  <p className="text-xs text-text-muted truncate">Compare semesters and grade spread</p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-primary font-outfit group-hover:translate-x-0.5 transition-transform shrink-0">
                <span>Open</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ) : null}
        </div>
      </div>

      <AnimatePresence>
        {openGrade ? (
          <PastGradeSheet
            course={{
              title: openGrade.course.courseTitle,
              code: openGrade.course.courseCode,
              semester: openGrade.semester,
              grade: openGrade.course.grade,
              total: isJunkOrEmpty(openGrade.course.grandTotal) ? null : getNumericValue(openGrade.course.grandTotal),
              range: openGrade.course.range,
            }}
            onClose={() => setOpenGrade(null)}
            onOpenDetails={() => {
              const code = openGrade.course.courseCode;
              setOpenGrade(null);
              handleCourseClick(code);
            }}
          />
        ) : null}
      </AnimatePresence>
    </PageShell>
  );
}
