/**
 * Universal Builders & Normalizers for Unified Domain Types in AmazeCC.
 *
 * Provides pure, deterministic creators that consolidate disparate localStorage
 * items and API responses into clean, strongly typed domain models.
 */

import type { UnifiedUserIdentity } from "@/types/auth";
import type { UnifiedSemesterAcademics, UnifiedExamSchedule } from "@/types/academics";
import type { UnifiedCourseMarkSummary, UnifiedSemesterMarks } from "@/types/marks";
import type { UnifiedFFCSState } from "@/types/ffcs";
import type { UnifiedCampusServices } from "@/types/campus";
import type { UnifiedEventsAndNotices } from "@/types/events";
import type { UnifiedSocialContext } from "@/types/social";
import type { UnifiedAppSettings } from "@/types/appSettings";
import type { AllGradesRes } from "@/types/data/allgrades";
import type { ExamItem } from "@/types/data/schedule";
import type {
  CabShareTrip,
  CabShareUser,
  ClassMarksStats,
  CredentialVaultSession,
  FFCSCourseLock,
  FFCSSettings,
  HostelData,
  SupportTicket,
} from "@/types/storage";
import type { BusRoute, TransportData } from "@/types/transport";
import type { PaymentsDuesData, PaymentReceiptsData, PaymentWalletData } from "@/types/payments";
import type { EventHubRegistration } from "@/types/data/eventhub";
import type { CircularItem, GitHubChangelogCache, RegistrationScheduleResponse } from "@/types/storage";
import type { SocialIdentity, SocialPeer, SocialStoredGrant } from "@/lib/social/types";
import type { SocialGroup, SocialTimetableCache } from "@/types/storage";
import type { CustomSyncMode } from "@/types/storage";
import type { FriendGroup, TimetableState } from "@/lib/ffcsTypes";
import type { CourseAssessmentItem, CourseExamSlot } from "@/types/course";
import { normalizeCourseList } from "@/lib/courseNormalizer";

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Identity fragments as stored by the login / profile flows. */
export interface IdentityProfileInput {
  studentName?: string;
  name?: string;
  registerNumber?: string;
  registrationNumber?: string;
  programme?: string;
  school?: string;
  campus?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  gender?: string;
  photo?: string;
  bloodGroup?: string;
}

export interface WhoAmIInput {
  name?: string;
  regNo?: string;
  email?: string;
  phone?: string;
  branch?: string;
  school?: string;
  campus?: string;
  photo?: string;
}

/**
 * Builds a UnifiedUserIdentity from disparate identity fragments.
 */
export function createUnifiedIdentity(params: {
  profile?: IdentityProfileInput | null;
  whoami?: WhoAmIInput | null;
  rawIds?: string | { VtopUsername?: string } | null;
  friendlyName?: string | null;
  session?: CredentialVaultSession | null;
  customImages?: Record<string, string> | null;
}): UnifiedUserIdentity {
  const { profile, whoami, rawIds, friendlyName, session, customImages } = params;

  // Resolve registration number
  let regNumber = "";
  if (typeof rawIds === "string") {
    regNumber = rawIds;
  } else if (rawIds?.VtopUsername) {
    regNumber = rawIds.VtopUsername;
  } else if (whoami?.regNo) {
    regNumber = whoami.regNo;
  } else if (profile?.registerNumber || profile?.registrationNumber) {
    regNumber = profile.registerNumber || profile.registrationNumber;
  }

  // Resolve student name
  const name = whoami?.name || profile?.name || profile?.studentName || regNumber;

  return {
    regNumber: regNumber.trim().toUpperCase(),
    name: name.trim(),
    friendlyName: (friendlyName || "").trim(),
    programme: profile?.programme || whoami?.branch,
    school: profile?.school || whoami?.school,
    campus: profile?.campus || whoami?.campus,
    email: whoami?.email || profile?.email,
    phone: whoami?.phone || profile?.phone || profile?.mobile,
    gender: profile?.gender,
    photo: whoami?.photo || profile?.photo,
    bloodGroup: profile?.bloodGroup,
    session: session || undefined,
    customImages: customImages || undefined,
    updatedAt: Date.now(),
  };
}

/**
 * Builds UnifiedSemesterAcademics from attendance, schedule, and grade payloads.
 *
 * `attendanceData` / `scheduleData` come from atoms whose payloads are
 * unvalidated API/storage shapes, so they are parsed defensively from
 * `unknown` rather than trusted to a nominal type.
 */
export function createUnifiedAcademics(params: {
  attendanceData?: unknown;
  scheduleData?: unknown;
  gradesData?: AllGradesRes & { cgpaDetails?: { cgpa?: string } };
  isFrozen?: boolean;
  saturdayOverride?: string;
}): UnifiedSemesterAcademics {
  const { attendanceData, scheduleData, gradesData, isFrozen = false, saturdayOverride } = params;

  const attendance = asRecord(attendanceData);
  const schedule = asRecord(scheduleData);

  const semesterId = stringValue(attendance.semester) || stringValue(schedule.semester);
  const rawList = Array.isArray(attendance.attendance) ? attendance.attendance : [];
  const courses = normalizeCourseList(rawList as Array<Record<string, unknown>>);

  let totalAttended = 0;
  let totalConducted = 0;

  for (const c of courses) {
    if (c.attendance) {
      totalAttended += c.attendance.attendedClasses;
      totalConducted += c.attendance.totalClasses;
    }
  }

  const overallPct = totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 10000) / 100 : 0;

  // Normalize exam schedule
  const examSchedule: UnifiedExamSchedule = {
    fat: [],
    cat1: [],
    cat2: [],
    other: [],
  };

  const rawExams = asRecord(schedule.Schedule);
  const mapExam = (item: ExamItem, name: string): CourseExamSlot => ({
    examName: name,
    examDate: stringValue(item.examDate),
    examSession: stringValue(item.examSession),
    reportingTime: stringValue(item.reportingTime),
    examTime: stringValue(item.examTime),
    venue: stringValue(item.venue),
    seatLocation: stringValue(item.seatLocation),
    seatNo: stringValue(item.seatNo),
  });
  examSchedule.fat = (Array.isArray(rawExams.FAT) ? (rawExams.FAT as ExamItem[]) : []).map((item) =>
    mapExam(item, "FAT"),
  );
  examSchedule.cat1 = (Array.isArray(rawExams.CAT1) ? (rawExams.CAT1 as ExamItem[]) : []).map((item) =>
    mapExam(item, "CAT1"),
  );
  examSchedule.cat2 = (Array.isArray(rawExams.CAT2) ? (rawExams.CAT2 as ExamItem[]) : []).map((item) =>
    mapExam(item, "CAT2"),
  );

  return {
    semesterId,
    courses,
    totalAttendedClasses: totalAttended,
    totalConductedClasses: totalConducted,
    overallAttendancePercentage: overallPct,
    overallAttendanceFormatted: `${overallPct.toFixed(2)}%`,
    examSchedule,
    grades: gradesData || undefined,
    cgpa: gradesData?.cgpaDetails?.cgpa,
    isFrozen,
    saturdayOverride,
    lastSyncedAt: Date.now(),
  };
}

export interface RawAssessmentInput {
  slNo?: string | number;
  title?: string;
  maxMark?: string | number;
  weightagePercent?: string | number;
  scoredMark?: string | number | null;
  weightageMark?: string | number | null;
  status?: string;
  component?: string;
}

export interface RawMarkInput {
  classNbr?: string | number;
  classId?: string | number;
  courseCode?: string;
  courseTitle?: string;
  courseType?: string;
  assessments?: RawAssessmentInput[];
}

/**
 * Builds UnifiedSemesterMarks from marks arrays, cohort curves, and frozen tokens.
 */
export function createUnifiedMarks(params: {
  semesterId: string;
  rawMarks?: RawMarkInput[];
  marksStats?: Record<string, ClassMarksStats>;
  marksFrozenTokens?: string[];
  hasBackfillV2?: boolean;
}): UnifiedSemesterMarks {
  const { semesterId, rawMarks = [], marksStats = {}, marksFrozenTokens = [], hasBackfillV2 = false } = params;

  const courses: Record<string, UnifiedCourseMarkSummary> = {};

  let totalScored = 0;
  let totalMax = 0;

  for (const raw of rawMarks) {
    const classId = String(raw.classNbr ?? raw.classId ?? "");
    const courseCode = String(raw.courseCode || "")
      .trim()
      .toUpperCase();
    const courseTitle = String(raw.courseTitle || "").trim();

    const assessments: CourseAssessmentItem[] = Array.isArray(raw.assessments)
      ? raw.assessments.map((a): CourseAssessmentItem => ({
          slNo: a.slNo != null ? String(a.slNo) : undefined,
          title: a.title || "",
          maxMark: Number(a.maxMark) || 0,
          weightagePercent: Number(a.weightagePercent) || 0,
          scoredMark:
            a.scoredMark !== null && a.scoredMark !== undefined && a.scoredMark !== "" ? Number(a.scoredMark) : null,
          weightageMark:
            a.weightageMark !== null && a.weightageMark !== undefined && a.weightageMark !== ""
              ? Number(a.weightageMark)
              : null,
          status: a.status || "",
          component: a.component === "theory" || a.component === "lab" ? a.component : undefined,
        }))
      : [];

    let courseScored = 0;
    let courseMax = 0;
    let courseWeightScored = 0;
    let courseWeightMax = 0;

    for (const a of assessments) {
      if (a.scoredMark !== null) courseScored += a.scoredMark;
      courseMax += a.maxMark;
      if (a.weightageMark !== null) courseWeightScored += a.weightageMark;
      courseWeightMax += a.weightagePercent;
    }

    totalScored += courseWeightScored;
    totalMax += courseWeightMax;

    // Filter frozen tokens belonging to this course
    const courseFrozen = marksFrozenTokens.filter((t) => t.startsWith(`${classId}::`));
    const isFrozen = courseFrozen.some((t) => t.includes("overall"));

    courses[classId || courseCode] = {
      classId,
      courseCode,
      courseTitle,
      courseType: raw.courseType,
      assessments,
      totalScored: courseScored,
      totalMax: courseMax,
      totalWeightageScored: courseWeightScored,
      totalWeightageMax: courseWeightMax,
      cohortStats: marksStats[classId] || undefined,
      frozenTokens: courseFrozen,
      isFrozen,
    };
  }

  return {
    semesterId,
    courses,
    overallScoredWeightage: totalScored,
    overallMaxWeightage: totalMax,
    hasBackfillV2,
    lastSyncedAt: Date.now(),
  };
}

/**
 * Builds UnifiedFFCSState from settings, course locks, layout modes, and catalog rows.
 */
export function createUnifiedFFCSState(params: {
  settings: Partial<FFCSSettings>;
  layoutMode?: "guided" | "modern" | "classic";
  courseLocks?: FFCSCourseLock[];
  catalogCourses?: ReadonlyArray<Record<string, unknown>>;
  timetables?: TimetableState[];
  activeTimetableId?: string;
  isFacultyGuideDismissed?: boolean;
  friendGroups?: FriendGroup[];
}): UnifiedFFCSState {
  return {
    settings: (params.settings || {}) as FFCSSettings,
    layoutMode: params.layoutMode || "guided",
    courseLocks: params.courseLocks || [],
    availableCourses: normalizeCourseList([...(params.catalogCourses || [])] as Array<Record<string, unknown>>),
    timetables: params.timetables || [],
    activeTimetableId: params.activeTimetableId,
    isFacultyGuideDismissed: Boolean(params.isFacultyGuideDismissed),
    friendGroups: params.friendGroups || [],
  };
}

/**
 * Builds UnifiedCampusServices from CabShare, transport, and payment payloads.
 */
export function createUnifiedCampusServices(params: {
  cabUser?: CabShareUser | null;
  cabTrips?: CabShareTrip[] | null;
  busRoutes?: BusRoute[] | null;
  transportData?: TransportData | null;
  busPromptDismissed?: boolean;
  paymentsDues?: PaymentsDuesData | null;
  paymentReceipts?: PaymentReceiptsData | null;
  paymentWallet?: PaymentWalletData | null;
  hostel?: HostelData;
}): UnifiedCampusServices {
  return {
    cabShare: {
      user: params.cabUser,
      trips: params.cabTrips || [],
    },
    transport: {
      busRoutes: params.busRoutes || [],
      userRegistration: params.transportData,
      isPromptDismissed: Boolean(params.busPromptDismissed),
    },
    payments: {
      dues: params.paymentsDues,
      receipts: params.paymentReceipts?.receipts || [],
      wallet: params.paymentWallet || { ledgerINR: [], ledgerUSD: [] },
    },
    hostel: params.hostel,
  };
}

/**
 * Builds UnifiedEventsAndNotices from registered events, circulars, and schedules.
 */
export function createUnifiedEventsAndNotices(params: {
  registeredEvents?: EventHubRegistration[] | null;
  circulars?: CircularItem[] | null;
  registrationSchedule?: RegistrationScheduleResponse | null;
}): UnifiedEventsAndNotices {
  return {
    registeredEvents: params.registeredEvents || [],
    circulars: params.circulars || [],
    registrationSchedule: params.registrationSchedule,
    updatedAt: Date.now(),
  };
}

/**
 * Builds UnifiedSocialContext from social identity, peers, peer timetables, and grants.
 */
export function createUnifiedSocialContext(params: {
  regNumber: string;
  identity?: SocialIdentity;
  peers?: SocialPeer[];
  groups?: SocialGroup[];
  peerTimetables?: Record<string, SocialTimetableCache>;
  grants?: SocialStoredGrant[];
}): UnifiedSocialContext {
  return {
    regNumber: params.regNumber,
    identity: params.identity,
    peers: params.peers || [],
    groups: params.groups || [],
    peerTimetables: params.peerTimetables || {},
    grants: params.grants || [],
  };
}

/**
 * Builds UnifiedAppSettings from theme, diagnostic, tickets, and changelog caches.
 */
export function createUnifiedAppSettings(params: {
  theme?: "light" | "dark" | "system" | null;
  phDebug?: boolean | string | null;
  appIcon?: string | null;
  activityTreeYears?: number[] | null;
  supportTickets?: SupportTicket[] | null;
  customSyncModes?: CustomSyncMode[] | null;
  changelog?: GitHubChangelogCache | null;
  hasSelectedInterface?: boolean | string | null;
  isPushPromptDismissed?: boolean | string | null;
}): UnifiedAppSettings {
  return {
    theme: params.theme || "system",
    phDebug: params.phDebug === true || params.phDebug === "true",
    appIcon: params.appIcon || "default",
    activityTreeYears: params.activityTreeYears || [],
    supportTickets: params.supportTickets || [],
    customSyncModes: params.customSyncModes || [],
    changelog: params.changelog,
    hasSelectedInterface: params.hasSelectedInterface === true || params.hasSelectedInterface === "true",
    isPushPromptDismissed: params.isPushPromptDismissed === true || params.isPushPromptDismissed === "true",
  };
}
