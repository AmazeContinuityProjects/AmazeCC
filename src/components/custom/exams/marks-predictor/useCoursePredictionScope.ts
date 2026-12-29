"use client";

import { useEffect, useMemo, useState } from "react";
import { remapCohortStats } from "@/lib/marksSync";
import { isRelativeGrading, manualClassStats, type ClassStats } from "@/lib/gradeBoundaries";
import {
  computeCoursePrediction,
  createPredictorAssessmentsFromVTOP,
  safeNumber,
  type CoursePredictionResult,
} from "@/lib/marksPredictor";
import {
  baseCourseCode,
  cleanOnlineCourseTitle,
  findReleasedOnlineGrade,
  isOnlineCourse,
  releasedOnlineCourses,
  type ReleasedGrade,
} from "@/lib/onlineCourseGrades";
import {
  getCoursePredictorState,
  resetCoursePredictorState,
  saveCoursePredictorState,
  type StoredCourseState,
  type CustomCourseMock,
} from "@/lib/marksPredictorStorage";

/**
 * A single enrolled course, as the predictor sees it.
 *
 * `theoryCourse` / `labCourse` are the raw VTOP payloads. An embedded course
 * carries both — VTOP emits the two halves as separate rows sharing one
 * course code, the lab identified by its `L` slot — and the predictor blends
 * them, exactly as the course marks subpage records one blended grade.
 * A custom subject carries neither and gets its regimen entirely from storage.
 */
export interface EnrolledCourseItem {
  courseCode: string;
  courseTitle: string;
  courseType: string;
  credits: number;
  /**
   * VTOP's grading system field ("ACE" or otherwise), carried for the shared
   * curve rule. Older dumps may not publish one — the item stays without it
   * and the ladder resolves exactly like the marks subpage does for the same
   * payload: "Theory Only" under a non-ACE system is still curve-eligible.
   */
  courseSystem?: string;
  theoryCourse?: any;
  labCourse?: any;
  isCustom?: boolean;
  /** Explicit component credit split (used for custom courses / known splits). */
  theoryCredits?: number;
  labCredits?: number;
  /** Set once VTOP publishes an online (NPTEL) course's grade; it replaces the prediction. */
  releasedGrade?: ReleasedGrade;
}

export interface CourseConfig {
  theory: any[];
  lab: any[];
  theoryCredits: number;
  labCredits: number;
}

const componentCreditsFor = (payload: any, isLab: boolean): number => {
  const credits = safeNumber(payload?.credits, 0);
  if (credits > 0) return credits;
  return isLab ? 1 : 3;
};

/**
 * The weightage facts a regimen may not touch.
 *
 * - A **published** assessment — VTOP recorded real marks for it (not a
 *   what-if) — has a frozen weightage. The number is a fact of the cohort;
 *   letting what-ifs rewrite it would let a question paper be re-weighted
 *   after it was written.
 * - The **FAT** holds 40% of the theory total and the lab's own FAT holds 40%
 *   of the lab total. Until those final weightages publish, the slot is
 *   reserved at exactly that share, so "what do I still need on the FAT" is
 *   always answered against the real final-exam mass — and the slot cannot be
 *   spent on extra quizzes.
 */
export const COMPONENT_TOTAL_WEIGHT = 100;
export const FAT_RESERVED_WEIGHT = 40;

/** True when VTOP has recorded real marks for this assessment (not a what-if). */
export const isAssessmentPublished = (asm: { scoredMark: number | null; isSimulated?: boolean }): boolean =>
  !asm.isSimulated && asm.scoredMark !== null && asm.scoredMark !== undefined;

/** The final exam row itself, theory ("FAT") or lab ("Lab FAT") by title. */
export const isFinalExamAssessment = (asm: { title: string }): boolean =>
  /fat|final assessment/i.test(String(asm.title).trim());

export type WeightFreeze = { frozen: false } | { frozen: true; reason: "published" | "fat-reserved" | "fat-published" };

/** Whether a row's weightage is locked, and why — for the rows and the editors
 * to render the lock with the same rule. */
export const weightFreezeFor = (asm: {
  title: string;
  scoredMark: number | null;
  isSimulated?: boolean;
}): WeightFreeze => {
  const published = isAssessmentPublished(asm);
  const isFinal = isFinalExamAssessment(asm);
  if (published && isFinal) return { frozen: true, reason: "fat-published" };
  if (published) return { frozen: true, reason: "published" };
  if (isFinal) return { frozen: true, reason: "fat-reserved" };
  return { frozen: false };
};

/**
 * Is the final exam the only assessment still waiting on a mark?
 *
 * The target card's gate. "What do I need in the FAT" only means something
 * once every other row carries a mark — before that the answer moves with
 * each blank the reader has yet to fill, and showing it early reads as a
 * promise the page cannot keep. True when every non-final row in every
 * existing half is marked AND a final-exam row exists at all.
 *
 * The card's own FAT (the theory FAT when a theory half exists, otherwise
 * the Lab FAT) is the one still open — it is the variable being asked
 * about. Every *other* component's FAT — the Lab FAT of a combined course —
 * counts as an ordinary missing mark: until the reader places it by hand
 * (or simulates it), the gate stays shut, because a theory-only answer that
 * ignores a blank Lab half is a number without a foundation.
 *
 * Takes the prediction rather than raw lists because that is what both the
 * page and the solver hold when they ask.
 */
export const onlyFatRemains = (prediction: CoursePredictionResult): boolean => {
  // Mirrors the solver's `theoryStats ? theory FAT : lab FAT` half choice.
  const solvesTheory = prediction.theoryStats !== null;
  const halves = [
    { list: prediction.theoryStats?.assessments, solved: solvesTheory },
    { list: prediction.labStats?.assessments, solved: !solvesTheory },
  ];
  let sawFinal = false;
  let sawRow = false;
  for (const { list, solved } of halves) {
    if (!list) continue;
    for (const asm of list) {
      sawRow = true;
      if (isFinalExamAssessment(asm)) {
        sawFinal = true;
        if (!solved && (asm.scoredMark === null || asm.scoredMark === undefined)) return false;
        continue;
      }
      if (asm.scoredMark === null || asm.scoredMark === undefined) return false;
    }
  }
  return sawRow && sawFinal;
};

/** The weight a component still has open: the total minus everything already
 * allocated in it (published facts, the reserved final exam, the user's own
 * addenda). What a new assessment may claim. */
export const remainingWeightFor = (list: readonly { weightagePercent?: number | string | null }[]): number =>
  Math.max(
    0,
    Math.round((COMPONENT_TOTAL_WEIGHT - list.reduce((sum, a) => sum + safeNumber(a.weightagePercent, 0), 0)) * 10) /
      10,
  );

/**
 * The final exam's share is law — but only while it fits.
 *
 * The theory FAT holds 40% of the theory total and the lab FAT holds 40% of
 * the lab total. Until VTOP publishes those weightages, a regimen that says
 * otherwise (a stale payload row, a mangled stored state) is corrected here,
 * so "what do I still need on the FAT" is always answered against the real
 * 40% final-exam mass. Once the marks publish, the cohort's own number is
 * the frozen fact (VIT publishes the FAT at 40 anyway).
 *
 * The one case the law yields: pinning would push the list past 100. A feed
 * that listed more than 60% without its final (or an auto-inserted FAT
 * already filling the gap at a smaller share) would have every weight on the
 * page read against an inflated total — so the row keeps the weight it
 * arrived with instead, and the list never overflows because of this pin.
 */
export const pinReservedFinalExamWeight = <
  T extends { title: string; scoredMark: number | null; isSimulated?: boolean; weightagePercent: number },
>(
  list: readonly T[],
): T[] => {
  const pinnedTotal = list.reduce((sum, item) => {
    const weight =
      isFinalExamAssessment(item) && !isAssessmentPublished(item)
        ? FAT_RESERVED_WEIGHT
        : safeNumber(item.weightagePercent, 0);
    return sum + weight;
  }, 0);
  if (pinnedTotal > COMPONENT_TOTAL_WEIGHT) return [...list];

  return list.map((item) => {
    if (!isFinalExamAssessment(item) || isAssessmentPublished(item)) return item;
    return safeNumber(item.weightagePercent, 0) === FAT_RESERVED_WEIGHT
      ? item
      : { ...item, weightagePercent: FAT_RESERVED_WEIGHT };
  });
};

/**
 * The card's own FAT is frozen at zero — but only the half the card asks
 * about. A combined (theory + lab) course solves its theory FAT, so that one
 * never takes a mark while its Lab FAT stays an ordinary editable row; a
 * lab-only course freezes the Lab FAT instead.
 *
 * An unpublished final-exam mark never enters the prediction — the solver's
 * whole job is to say what the reader still needs in it, so a what-if typed
 * (or simulated) into that row would both count as ground already won and
 * silence the answer. Stripping it here — at the single door between stored
 * config and the engine — keeps every surface (ladder, solver, sheet) on the
 * same zero without rewriting stored state. A VTOP-posted mark is a fact and
 * stays: it just moves the target card out of the way instead.
 */
export const freezeFinalExamMarks = <T extends { title: string; scoredMark: number | null; isSimulated?: boolean }>(
  list: readonly T[],
  frozen: boolean = true,
): T[] =>
  frozen
    ? list.map((item) =>
        isFinalExamAssessment(item) && !isAssessmentPublished(item) && item.scoredMark !== null
          ? { ...item, scoredMark: null, isSimulated: false }
          : item,
      )
    : [...list];

/**
 * One definition of "embedded" for the predictor's surfaces.
 *
 * Three rules were in circulation and they disagreed: the page tested
 * `courseType.includes("lab")`, the config tested `includes("embedded")`,
 * the engine tests the assessment arrays it was handed. A "Lab Only" course
 * was embedded to the page and not to the config, so the carousel offered
 * halves the credit math did not blend and the regimen editor flashed a
 * Theory tab for a subject with no theory. This is the config's rule — the
 * label says embedded, or the payload carries both halves — which is the
 * one the credit defaults already follow. The engine keeps its array-based
 * read on purpose: it never sees the payload, only what it was given.
 */
export const isEmbeddedCourse = (courseType: string, theoryCourse?: unknown, labCourse?: unknown): boolean =>
  /embedded/i.test(String(courseType ?? "")) || Boolean(theoryCourse && labCourse);

/**
 * Build a course's assessment configuration from its stored overrides, falling
 * back to VTOP's published assessments and finally to the built-in preset.
 *
 * Same resolution the old inline tab code used, extracted so the per-course
 * page and the global list cannot disagree on what "the regimen" is.
 *
 * The credit defaults are payload-driven rather than label-only: a merged
 * "Embedded Theory" item carries both payloads, and its lab half needs its own
 * credit to pull any weight in the blended prediction — a lab analysed at zero
 * credits is a lab the grade predictor pretends does not exist.
 */
export function buildCourseConfig(course: EnrolledCourseItem | null, saved?: StoredCourseState | null): CourseConfig {
  if (!course) return { theory: [], lab: [], theoryCredits: 3, labCredits: 1 };

  const type = course.courseType.toLowerCase();
  const isLabOnly = type.includes("lab only");
  const hasLabText = type.includes("lab");
  const hasTheoryPayload = Boolean(course.theoryCourse);
  const hasLabPayload = Boolean(course.labCourse);
  const isEmbedded = isEmbeddedCourse(course.courseType, course.theoryCourse, course.labCourse);

  const theoryCredits =
    saved?.theoryCredits ??
    (hasTheoryPayload
      ? componentCreditsFor(course.theoryCourse, false)
      : (course.theoryCredits ?? (!isLabOnly ? 3 : 0)));
  const labCredits =
    saved?.labCredits ??
    (hasLabPayload
      ? componentCreditsFor(course.labCourse, true)
      : (course.labCredits ?? (hasLabText || isEmbedded ? 1 : 0)));

  let theory = saved?.theoryAssessments;
  let lab = saved?.labAssessments;

  if (!theory && !isLabOnly) {
    theory = createPredictorAssessmentsFromVTOP(course.theoryCourse, "theory");
  }
  if (!lab && (hasLabText || hasLabPayload)) {
    lab = createPredictorAssessmentsFromVTOP(course.labCourse, "lab");
  }

  return {
    theory: pinReservedFinalExamWeight(theory || []),
    lab: pinReservedFinalExamWeight(lab || []),
    theoryCredits,
    labCredits,
  };
}

/**
 * Parse every enrolled course out of the VTOP payloads.
 *
 * The marks route (see the API's `marks.ts`) emits each component of an
 * embedded course as its own row — same `courseCode`, the lab's `slot` starts
 * with "L" — and older dumps tag the component onto the code itself
 * (`CSE1001 (L)`). Both are folded back into the parent here, because grade
 * history, the course subpage and vtop itself treat an embedded course as one
 * blended grade, not two subjects. Anything with no parent (a true lab-only
 * elective) stays its own row.
 *
 * Merged items also carry the summed credits — theory 3 + lab 1 = 4 — so the
 * SGPA aggregation weights the course once at full mass instead of only the
 * half that happened to arrive first.
 *
 * `released` carries VTOP's grade history and the semester being shown. An
 * online course graded there gets its `releasedGrade`, and one that appears
 * only there still joins the roster.
 */
export function buildEnrolledCourses(
  marksData: any,
  attendance: readonly any[] | undefined,
  customCourses: readonly CustomCourseMock[],
  released?: { grades: unknown; semesterId?: string | null },
): EnrolledCourseItem[] {
  const map = new Map<string, EnrolledCourseItem>();

  const componentSum = (item: EnrolledCourseItem): number => {
    if (item.isCustom) return item.credits;
    const theory = item.theoryCourse ? componentCreditsFor(item.theoryCourse, false) : 0;
    const lab = item.labCourse ? componentCreditsFor(item.labCourse, true) : 0;
    return theory + lab;
  };

  const upsert = (rawCode: string, payload: any, sourceTitle: string, fromAttendance = false) => {
    const baseCode = baseCourseCode(rawCode) || baseCourseCode(sourceTitle);
    if (!baseCode) return;

    const rawTitle = String(sourceTitle ?? "").trim();
    const courseTitle = rawTitle || baseCode;
    const slotText = String(payload?.slot ?? payload?.slotName ?? "");
    const isLab =
      String(payload?.courseType ?? "")
        .toLowerCase()
        .includes("lab") || slotText.toLowerCase().startsWith("l");

    if (!map.has(baseCode)) {
      const isOnline = isOnlineCourse(payload?.courseType, rawTitle);
      const fallbackType = isOnline ? "Online Course" : isLab ? "Lab Only" : "Theory Only";
      map.set(baseCode, {
        courseCode: baseCode,
        courseTitle: isOnline ? cleanOnlineCourseTitle(courseTitle, baseCode) : courseTitle,
        courseType: String(payload?.courseType ?? "").trim() || fallbackType,
        credits: componentCreditsFor(payload, isLab),
        courseSystem: String(payload?.courseSystem ?? "").trim() || undefined,
        theoryCourse: !isLab ? payload : undefined,
        labCourse: isLab ? payload : undefined,
      });
      return;
    }

    const existing = map.get(baseCode)!;
    if (isLab) {
      // Spread-merge like the course subpage: an attendance row fills the
      // fields the marks row lacked without discarding its class id.
      existing.labCourse = {
        ...(existing.labCourse ?? {}),
        ...payload,
        ...(fromAttendance ? { classNbr: payload?.classId || payload?.classNbr || existing.labCourse?.classNbr } : {}),
        courseCode: baseCode,
        courseTitle,
      };
    } else {
      existing.theoryCourse = { ...(existing.theoryCourse ?? {}), ...payload, courseCode: baseCode, courseTitle };
      // The theory half's title is the course's name; a lab-first arrival can
      // have parked a "... Lab" label on the parent.
      if (
        existing.courseTitle.toLowerCase().endsWith("lab") &&
        courseTitle &&
        !courseTitle.toLowerCase().endsWith("lab")
      ) {
        existing.courseTitle = courseTitle;
      }
    }
    // A blended pair is declared by its composition, not by whoever arrived:
    // relabel to "Embedded Theory" only once the item truly carries both
    // halves. VTOP's own row already said what a course is, and every course
    // gets an attendance row under the same code — the forced relabel used to
    // fire on that twin, so real "Lab Only" electives read as ETL on the list
    // and even gained curve eligibility their lab halves don't hold.
    if (existing.theoryCourse && existing.labCourse && !existing.courseType.toLowerCase().includes("embedded")) {
      existing.courseType = "Embedded Theory";
    }
    // A merged course's system is whichever half published one — the theory
    // half is VTOP's canonical carrier, so an arriving theory wins.
    existing.courseSystem =
      String(existing.theoryCourse?.courseSystem ?? "").trim() ||
      existing.courseSystem ||
      String(existing.labCourse?.courseSystem ?? "").trim() ||
      undefined;
    existing.credits = componentSum(existing);
  };

  const rawCourses = Array.isArray(marksData?.courses) ? marksData.courses : [];
  rawCourses.forEach((c: any) => {
    if (!c) return;
    const rawCode = String(c.courseCode || c.code || "").trim();
    const rawTitle = String(c.courseTitle || c.title || "").trim();
    if (!rawCode && !rawTitle) return;
    upsert(rawCode, c, rawTitle);
  });

  if (Array.isArray(attendance)) {
    attendance.forEach((att: any) => {
      if (!att?.courseCode) return;
      upsert(String(att.courseCode), att, String(att.courseTitle || "").trim(), true);
    });
  }

  if (released) {
    for (const item of map.values()) {
      const grade = findReleasedOnlineGrade(released.grades, released.semesterId, item);
      if (!grade) continue;
      item.releasedGrade = grade;
      if (grade.credits !== null) item.credits = grade.credits;
    }
    for (const row of releasedOnlineCourses(released.grades, released.semesterId)) {
      if (map.has(row.courseCode)) continue;
      map.set(row.courseCode, {
        courseCode: row.courseCode,
        courseTitle: row.courseTitle,
        courseType: "Online Course",
        // Unknown credits stay 0, which keeps the course out of the GPA
        // instead of weighting it by a guess.
        credits: row.released.credits ?? 0,
        releasedGrade: row.released,
      });
    }
  }

  customCourses.forEach((custom) => {
    map.set(custom.courseCode, {
      courseCode: custom.courseCode,
      courseTitle: custom.courseTitle,
      courseType: custom.courseType,
      credits: custom.theoryCredits + custom.labCredits,
      theoryCredits: custom.theoryCredits,
      labCredits: custom.labCredits,
      isCustom: true,
    });
  });

  return Array.from(map.values());
}

/**
 * The cohort statistics in the shape the predictor reads.
 *
 * The sync engine's atom stores the server payload verbatim: the entry is
 * flat — `{ count, mean, sd, assessments }`, with assessment rows keyed by
 * digest. The pages read `marksStats[classNbr].overall` plus a map keyed by
 * VTOP title, so this re-keys the payload with the same `remapCohortStats`
 * the marks subpage runs before its ladder can find a class distribution.
 * Reading the raw atom directly found no `overall` anywhere — that is what
 * silently forced the global subject list onto the fixed ladder while the
 * per-course pages (fed the remapped map by the subpage) curved correctly.
 */
export function useRemappedCourseStats(
  marksStats?: Record<string, any>,
  courses: readonly EnrolledCourseItem[] = [],
): Record<string, any> {
  const [remapped, setRemapped] = useState<Record<string, any>>({});

  useEffect(() => {
    let cancelled = false;
    const stored = marksStats as Record<string, any> | undefined;

    if (!stored || Object.keys(stored).length === 0) {
      setRemapped({});
      return;
    }

    // `remapCohortStats` groups by `theory`/`lab`, so project the items onto
    // its group shape — the payloads carry the class ids and assessment
    // titles it joins digests against.
    const groups = courses.map((course) => ({
      theory: course.theoryCourse,
      lab: course.labCourse,
    }));

    remapCohortStats(stored, groups as any)
      .then((next) => {
        if (!cancelled) setRemapped(next);
      })
      .catch(() => {
        if (!cancelled) setRemapped({});
      });

    return () => {
      cancelled = true;
    };
  }, [marksStats, courses]);

  return remapped;
}

/**
 * One course's predictor state: its regimen, its prediction, and the cohort
 * statistics that match it.
 *
 * Everything the user shapes — the what-if marks, the regimen, and the target
 * grade — persists in the course's storage key the moment it changes
 * (`saveCoursePredictorState`), so a course page reopens exactly as it was
 * left, across navigation and across sessions.
 *
 * The global subject list and the course subpage's "Grade Predictor" entry both
 * land on `CoursePredictorPage`, which mounts this keyed by course code — so a
 * course switch is a fresh mount, and unsaved edits to another course's regimen
 * can never leak into this one's hero numbers.
 *
 * `marksStats` must come in REMAPPED (`useRemappedCourseStats`): entries carry
 * an `overall` distribution and assessment stats keyed by VTOP title. A
 * custom subject has no class id — those get null and the hero renders the
 * "not enough data" row rather than an invented number.
 */
export function useCoursePredictionScope(course: EnrolledCourseItem | null, marksStats?: Record<string, any>) {
  const courseCode = course?.courseCode ?? "";

  const [config, setConfig] = useState<CourseConfig>(() =>
    buildCourseConfig(course, getCoursePredictorState(courseCode)),
  );

  // The target grade is a persisted goal, not view state: it survives
  // navigation and restarts in the same per-course storage key the regimen and
  // simulations use (`StoredCourseState.targetScore`, never read before this
  // hook exposed it).
  const [targetScore, setTargetScore] = useState<number | null>(() => {
    const stored = getCoursePredictorState(courseCode);
    const v = stored?.targetScore;
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  });

  // The reader's own class curve, when they have set one. Persisted with the
  // rest of the course's what-ifs, and read through `manualClassStats` so a
  // corrupt or out-of-range stored value simply means "no override".
  const [classStatsOverride, setClassStatsOverrideState] = useState<{ mean: number; sd: number } | null>(() => {
    const manual = manualClassStats(getCoursePredictorState(courseCode)?.classStatsOverride);
    return manual ? { mean: manual.mean, sd: manual.sd } : null;
  });

  /** Set (or with null, clear) the reader's own mean and σ. Invalid values are ignored. */
  const setClassStatsOverride = (next: { mean: number; sd: number } | null) => {
    if (next && !manualClassStats(next)) return;
    setClassStatsOverrideState(next);
    saveCoursePredictorState(courseCode, { classStatsOverride: next });
  };

  const persistTargetScore = (score: number) => {
    if (!Number.isFinite(score)) return;
    setTargetScore(score);
    saveCoursePredictorState(courseCode, { targetScore: score });
  };

  const updateConfig = (next: CourseConfig) => {
    setConfig(next);
    saveCoursePredictorState(courseCode, {
      theoryAssessments: next.theory,
      labAssessments: next.lab,
      theoryCredits: next.theoryCredits,
      labCredits: next.labCredits,
    });
  };

  // Reset = drop this course's stored overrides and rebuild from VTOP. The
  // course page is the only caller, and remounting is never needed because the
  // build is synchronous from the same inputs the initial state used.
  const reset = () => {
    resetCoursePredictorState(courseCode);
    setConfig(buildCourseConfig(course, null));
    // The stored values are gone, but this page also holds them in live state:
    // a manual curve (or goal) would keep applying to the prediction until a
    // remount unless it is cleared here too.
    setClassStatsOverrideState(null);
    setTargetScore(null);
  };

  // One course's class ladder: the class distribution VTOP exposed for its
  // class id, read the same way the marks subpage reads it — theory half's
  // class id first. Under a curve (`isRelativeGrading`) these mean/σ shift the
  // grade boundaries so "67% can be an A" reads identically on both screens.
  const syncedClassStats = useMemo<ClassStats | null>(() => {
    const classNbr = course?.theoryCourse?.classNbr || course?.labCourse?.classNbr;
    if (!classNbr) return null;
    const overall = marksStats?.[classNbr]?.overall;
    return overall && Number.isFinite(overall.mean) ? overall : null;
  }, [course, marksStats]);

  // The reader's own curve wins over the synced one while it is set.
  const classStats = useMemo<ClassStats | null>(
    () => manualClassStats(classStatsOverride) ?? syncedClassStats,
    [classStatsOverride, syncedClassStats],
  );

  // Whether this course is graded on a curve at all — a hand-entered mean and
  // σ only mean something where Table 5 applies.
  const curveEligible = course ? isRelativeGrading(course.courseSystem ?? null, course.courseType) : false;

  const prediction = useMemo(() => {
    if (!course) return null;
    // The card's half decides which FAT freezes: a theory-carrying course
    // asks about its theory FAT (frozen) and keeps the Lab FAT an ordinary
    // editable row; a lab-only course freezes the Lab FAT instead.
    const solvesTheory = config.theory.length > 0;
    return computeCoursePrediction({
      courseCode: course.courseCode,
      courseTitle: course.courseTitle,
      courseType: course.courseType,
      theoryAssessments: freezeFinalExamMarks(config.theory, solvesTheory),
      labAssessments: freezeFinalExamMarks(config.lab, !solvesTheory),
      theoryCredits: config.theoryCredits,
      labCredits: config.labCredits,
      // Always a key (null when absent) so the prediction resolves the
      // ladder like the marks subpage does for the same payload rather
      // than defaulting to the fixed one.
      courseSystem: course.courseSystem ?? null,
      classStats,
    });
  }, [course, config, classStats]);

  // Cohort statistics for this course's assessments, keyed the same way the
  // course marks subpage reads them: by the class id VTOP stamps on either the
  // theory or the lab payload.
  const assessmentStats = useMemo(() => {
    const classNbr = course?.theoryCourse?.classNbr || course?.labCourse?.classNbr;
    if (!classNbr) return null;
    return marksStats?.[classNbr]?.assessments ?? null;
  }, [course, marksStats]);

  return {
    config,
    updateConfig,
    reset,
    prediction,
    assessmentStats,
    classStats,
    syncedClassStats,
    classStatsOverride,
    setClassStatsOverride,
    curveEligible,
    targetScore,
    persistTargetScore,
  };
}
