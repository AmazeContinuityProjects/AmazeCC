import { buildGradeBoundaries, isRelativeGrading, type ClassStats, type GradedBoundary } from "@/lib/gradeBoundaries";
import type { ParsedCourse } from "@/lib/ffcsTypes";
import { typeLabels } from "@/lib/ffcsConstants";

/**
 * The semester the public Grade Prediction Page describes.
 *
 * The public page is anonymous: there is no student, no VTOP session and no
 * stored semester to read, so the semester is a fact of the page and lives in
 * code. Fall 2026-27 is the latest completed allocation report, and its 497
 * courses / 2,362 sections are what the landing's live snapshot counts.
 *
 * Logged-in readers can switch (their marks are semester-scoped); this
 * constant is only the guest default and the page's canonical identity.
 */
export interface PredictorSemester {
  /** VTOP semester id, e.g. CH20262701. Also the stats cache key's semester part. */
  vtopId: string;
  /** FFCS report id whose CSV carries every course of the semester. */
  ffcsId: "fall-2026-2027" | "winter-2026-2027";
  /** Full label for headings and metadata. */
  label: string;
  /** Short label for chips and nav badges. */
  shortLabel: string;
  /** The friendly name the public page is known by. */
  friendlyName: string;
}

const FALL_SEMESTER: PredictorSemester = {
  vtopId: "CH20262701",
  ffcsId: "fall-2026-2027",
  label: "Fall Semester 2026-27",
  shortLabel: "Fall 26-27",
  friendlyName: "Fall Semester Prediction",
};

const WINTER_SEMESTER: PredictorSemester = {
  vtopId: "CH20262705",
  ffcsId: "winter-2026-2027",
  label: "Winter Semester 2026-27",
  shortLabel: "Winter 26-27",
  friendlyName: "Winter Semester Prediction",
};

/** The guest page's semester, fixed in code. */
export const PREDICTOR_PUBLIC_SEMESTER: PredictorSemester = FALL_SEMESTER;

/** Every semester the logged-in studio can read a catalog for. */
export const PREDICTOR_SEMESTERS: readonly PredictorSemester[] = [FALL_SEMESTER, WINTER_SEMESTER];

export function predictorSemesterForVtopId(vtopId?: string | null): PredictorSemester {
  const norm = String(vtopId ?? "")
    .trim()
    .toUpperCase();
  return PREDICTOR_SEMESTERS.find((semester) => semester.vtopId === norm) ?? PREDICTOR_PUBLIC_SEMESTER;
}

/* ── Catalogue ───────────────────────────────────────────────────────────── */

/** One registration section (one VTOP class id) of a course. */
export interface CourseSection {
  classId: string;
  slot: string;
  faculty: string;
  room: string;
  /** The faculty member's school, when the report carries it. */
  school: string;
  erpId?: string;
  batch?: string;
}

/** Every offering of one course code, as the semester report lists them. */
export interface CourseGroup {
  code: string;
  title: string;
  /** VTOP's course type text ("Theory Only", "Embedded Theory", …). */
  type: string;
  credits: number;
  sections: CourseSection[];
  /** Distinct schools employing this course's faculty, sorted. */
  schools: string[];
}

const clean = (value: unknown): string =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Collapse the report's one-row-per-section shape into one entry per course
 * code. Titles/types/credits come from the first row that carries them (the
 * report repeats them on every section, but a merged theory+lab listing can
 * leave one row blank).
 */
export function groupCatalogByCourse(rows: readonly ParsedCourse[]): CourseGroup[] {
  const groups = new Map<string, CourseGroup>();
  for (const row of rows) {
    const code = clean(row.CODE).toUpperCase();
    if (!code) continue;
    let group = groups.get(code);
    if (!group) {
      group = { code, title: "", type: "", credits: 0, sections: [], schools: [] };
      groups.set(code, group);
    }
    if (!group.title) group.title = clean(row.TITLE);
    if (!group.type) group.type = clean(row.TYPE);
    if (!group.credits) {
      const credits = Number(clean(row.CREDITS));
      if (Number.isFinite(credits) && credits > 0) group.credits = credits;
    }

    const school = clean(row.EMPLOYEE_SCHOOL);
    if (school && !group.schools.includes(school)) group.schools.push(school);

    const classIds = row.CLASS_ID ? [row.CLASS_ID] : (row.CLASS_IDS ?? []);
    for (const rawId of classIds) {
      const classId = clean(rawId).toUpperCase();
      if (!classId || group.sections.some((section) => section.classId === classId)) continue;
      group.sections.push({
        classId,
        slot: clean(row.SLOT),
        faculty: clean(row.FACULTY),
        room: clean(row.ROOM),
        school,
        ...(row.ERP_ID ? { erpId: clean(row.ERP_ID) } : {}),
        ...(row.BATCH ? { batch: clean(row.BATCH) } : {}),
      });
    }
  }

  const result = [...groups.values()];
  for (const group of result) {
    group.sections.sort((a, b) => a.slot.localeCompare(b.slot) || a.classId.localeCompare(b.classId));
    group.schools.sort();
  }
  return result.sort((a, b) => a.code.localeCompare(b.code));
}

/* ── Class statistics ────────────────────────────────────────────────────── */

/** What one class id's stats row carries (the upstream `/api/marks/stats` shape). */
export interface ClassStatEntry {
  count: number;
  mean: number;
  sd: number;
}

/** The stats endpoint accepts at most this many class ids per request. */
export const STATS_CHUNK_SIZE = 100;

/**
 * Dedupe, sort and cut a semester's class ids into request-sized chunks.
 *
 * Sorting is what makes the chunk a stable cache key: the same semester always
 * produces the same chunks, so the edge cache serves every visitor from one
 * upstream fetch per chunk instead of one per permutation.
 */
export function chunkClassIds(classIds: readonly string[], size = STATS_CHUNK_SIZE): string[][] {
  const unique = [...new Set(classIds.map((id) => clean(id).toUpperCase()).filter(Boolean))].sort();
  const chunks: string[][] = [];
  for (let index = 0; index < unique.length; index += size) {
    chunks.push(unique.slice(index, index + size));
  }
  return chunks;
}

/**
 * Pool several classes' mean/σ into one distribution.
 *
 * Each upstream row is a population summary (AmazeCC-API keeps Welford's
 * `m2` and divides by `count`), so the exact combination is by raw moments:
 * `E[X²] = σ² + μ²` per class, weighted by its count. A class nobody synced
 * (`count: 0`) contributes nothing rather than dragging the mean to 0.
 */
export function poolClassStats(entries: readonly (ClassStatEntry | undefined)[] | undefined): ClassStats | null {
  let total = 0;
  let weightedMean = 0;
  let weightedSecondMoment = 0;
  for (const entry of entries ?? []) {
    if (!entry || !(entry.count > 0)) continue;
    if (!Number.isFinite(entry.mean) || !Number.isFinite(entry.sd)) continue;
    const mean = Number(entry.mean);
    const sd = Math.max(0, Number(entry.sd));
    total += entry.count;
    weightedMean += entry.count * mean;
    weightedSecondMoment += entry.count * (sd * sd + mean * mean);
  }
  if (total <= 0) return null;
  const mean = weightedMean / total;
  const variance = Math.max(0, weightedSecondMoment / total - mean * mean);
  return { count: total, mean, sd: Math.sqrt(variance) };
}

/* ── Source choice ───────────────────────────────────────────────────────── */

/** The two servers a subject's statistics can be read from. */
export type StatsSource = "amazecc" | "unicc";

/**
 * Which server's statistics to use when the reader has not chosen: the one
 * with the larger sample. A tie (or no data at all) keeps AmazeCC, the
 * default. Because both are normally present, this is decided per subject
 * from the pooled counts, never from a global preference.
 */
export function pickSourceBySample(amazecc: ClassStats | null, unicc: ClassStats | null): StatsSource {
  return (unicc?.count ?? 0) > (amazecc?.count ?? 0) ? "unicc" : "amazecc";
}

/* ── Ladder ──────────────────────────────────────────────────────────────── */

/**
 * The report's short type code as the human label the rest of the app uses
 * (`TH` → "Theory Only", `ETH` → "Embedded Theory"); unknown codes pass through.
 */
export function courseTypeLabel(type: string): string {
  const key = String(type ?? "")
    .trim()
    .toUpperCase();
  return typeLabels[key] ?? type;
}

/**
 * The S–F ladder a course's class statistics imply: the curve when the course
 * type is relative-graded and the sample is usable, the absolute ladder
 * otherwise (the same rule the marks predictor applies).
 *
 * The report carries short codes (`TH`, `ETH`, `LA`…), and the curve rule reads
 * the semantic type, so the code is expanded first: without that every catalog
 * course would silently read as absolutely graded.
 */
export function courseLadder(stats: ClassStats | null | undefined, courseType: string): GradedBoundary[] {
  return buildGradeBoundaries(stats ?? null, isRelativeGrading(null, courseTypeLabel(courseType)));
}

/** One band of the ladder, in the shape the shared ladder chart draws. */
export interface LadderBandLike {
  grade: string;
  limit: number;
  width: number;
  range: string;
}

/** Expand boundaries into proportional bands (the same expansion the predictor page does). */
export function ladderBands(boundaries: readonly GradedBoundary[]): LadderBandLike[] {
  return boundaries.map((boundary, index) => {
    const ceiling = index === 0 ? 100 : boundaries[index - 1].limit;
    return {
      grade: boundary.grade,
      limit: boundary.limit,
      width: Math.max(0, ceiling - boundary.limit),
      range: boundary.grade === "F" ? `< ${ceiling}` : `≥ ${boundary.limit}`,
    };
  });
}

/**
 * The next grade the ladder still holds above `pct`, and the climb to it.
 * Null when the mark already sits in the top band.
 */
export function nextGrade(pct: number, boundaries: readonly GradedBoundary[]): { grade: string; climb: number } | null {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const currentIndex = boundaries.findIndex((band) => clamped >= band.limit);
  const index = currentIndex === -1 ? boundaries.length - 1 : currentIndex;
  if (index <= 0) return null;
  const next = boundaries[index - 1];
  return { grade: next.grade, climb: Math.max(0, next.limit - clamped) };
}

/* ── Stats cache keys ────────────────────────────────────────────────────── */

/** djb2, enough to keep a 100-id chunk key short and collision-safe for a cache. */
function hashKey(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index++) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

/** Session-cache key for one stats chunk; stable for the same semester + chunk. */
export function chunkCacheKey(semesterId: string, chunk: readonly string[]): string {
  return `predictor_stats_v1_${semesterId}_${chunk.length}_${hashKey(chunk.join(","))}`;
}

/* ── Landing snapshot ────────────────────────────────────────────────────── */

export interface SemesterSnapshot {
  courseCount: number;
  sectionCount: number;
  sectionsWithData: number;
  /** Median of the per-class means that have contributors; null when none do. */
  medianClassMean: number | null;
}

/** The headline numbers the guest landing shows, from the catalog + loaded stats. */
export function summarizeSemester(
  courses: readonly CourseGroup[],
  byClass: Readonly<Record<string, ClassStatEntry>>,
): SemesterSnapshot {
  const sectionCount = courses.reduce((sum, course) => sum + course.sections.length, 0);
  const means: number[] = [];
  let sectionsWithData = 0;
  for (const course of courses) {
    for (const section of course.sections) {
      const entry = byClass[section.classId];
      if (!entry || !(entry.count > 0) || !Number.isFinite(entry.mean)) continue;
      sectionsWithData += 1;
      means.push(entry.mean);
    }
  }
  means.sort((a, b) => a - b);
  const medianClassMean =
    means.length === 0
      ? null
      : means.length % 2 === 1
        ? means[(means.length - 1) / 2]
        : (means[means.length / 2 - 1] + means[means.length / 2]) / 2;
  return { courseCount: courses.length, sectionCount, sectionsWithData, medianClassMean };
}
