/**
 * LocalStorage Schema Definitions for AmazeCC.
 *
 * Provides an exhaustive, strongly typed specification for all keys written or read
 * from `window.localStorage` by AmazeCC across all modules and subpages.
 */

import type { PaymentReceiptsData, PaymentWalletData, PaymentsDuesData } from "./payments";
import type { BusRoute, TransportData } from "./transport";
import type { EventHubRegistration } from "./data/eventhub";
import type { AllGradesRes } from "./data/allgrades";
import type { ExamItem } from "./data/schedule";
import type { CourseItem as MarksCourseItem } from "./data/marks";
import type { attendanceItem } from "./data/attendance";
import type { ParsedCourse, TimetableState } from "../lib/ffcsTypes";
import type { BusyMap, SocialIdentity, SocialPeer, SocialStoredGrant } from "../lib/social/types";
import type { UnifiedUserIdentity } from "./auth";
import type { UnifiedSemesterAcademics } from "./academics";
import type { UnifiedSemesterMarks } from "./marks";
import type { UnifiedCampusServices } from "./campus";
import type { UnifiedEventsAndNotices } from "./events";
import type { UnifiedAppSettings } from "./appSettings";
import type { FriendGroup } from "../lib/ffcsTypes";
import type { ScannerSettings } from "../lib/scanner/settings";
import type { Settings } from "../store/settingsAtoms";
import type { LibraryDueResponse, PatronPages } from "../lib/libraries/koha";
import type { RawMoodleAssignment } from "../lib/moodleImport";

// ============================================================================
// Module Specific Payloads
// ============================================================================

export interface CabShareSeatOptions {
  requested?: number;
  available?: number;
}

export interface CabShareTripRequest {
  match_id: number;
  name: string;
  phone_number?: string;
  status: "pending" | "accepted" | "rejected" | string;
}

export interface CabShareTrip {
  trip_id: number;
  reg_number: string;
  from_hub_id: number;
  hub_id: number;
  travel_date: string;
  preferred_time: string;
  tolerance_hours: number;
  seat_options: CabShareSeatOptions;
  gender_preference: string;
  notes?: string;
  hub_name: string;
  from_hub_name?: string;
  name?: string;
  owner_name?: string;
  owner_phone?: string;
  status: "active" | "cancelled" | "completed" | string;
  requests?: CabShareTripRequest[];
  local_only?: boolean;
}

export interface CabShareUser {
  reg_number: string;
  name: string;
  phone_number: string;
  gender?: string;
}

export interface FFCSSettings {
  rankingMode: "none" | "balanced" | "faculty" | "time" | string;
  defaultSortBy: string;
  exportFormat: "png" | "pdf";
  separateCourseListExport: boolean;
  rankingPriorityOrder: string[];
  facultyMetricWeights: {
    wPct: number;
    lecture: number;
    da: number;
    vibe: number;
    [key: string]: number;
  };
  facultyScoreFilters: {
    minWPct: number;
    minLecture: number;
    minDa: number;
    minVibe: number;
    [key: string]: number;
  };
  minHalfDays: number;
  resultCap: number;
  removeHardResultLimit: boolean;
  showTour: boolean;
  showVerticalTimetableBesideWidgets: boolean;
  showGeneratorOptionPane: boolean;
}

export interface FFCSCourseLock {
  code: string;
  title?: string;
  allowedSlots: string[];
  allowedFaculty: string[];
}

export interface AttendanceStorageData {
  semester: string;
  attendance: attendanceItem[];
  timestamp?: number;
}

export interface ExamScheduleStorageData {
  semester: string;
  Schedule: {
    FAT: ExamItem[];
    CAT1: ExamItem[];
    CAT2: ExamItem[];
    [examName: string]: ExamItem[];
  };
  success: boolean;
}

export interface AssessmentMarksStat {
  count: number;
  mean: number;
  sd: number;
  component: "theory" | "lab";
  title: string;
}

export interface ClassMarksStats {
  count: number;
  mean: number;
  sd: number;
  assessments: Record<string, AssessmentMarksStat>;
}

export type CohortMarksStats = Record<string, ClassMarksStats>;

export interface StudentProfile {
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
  [key: string]: unknown;
}

export interface WhoAmIResponse {
  name: string;
  regNo: string;
  email?: string;
  phone?: string;
  branch?: string;
  school?: string;
  campus?: string;
  photo?: string;
  [key: string]: unknown;
}

export interface SupportTicket {
  id: string;
  ticket_number: number;
  status: "open" | "resolved" | "pending" | string;
  unread_count: number;
  last_message: string;
  last_message_at: string;
  message_count: number;
  created_at: string;
}

export interface CustomSyncStep {
  op: string;
  args?: Record<string, unknown>;
  background?: boolean;
}

export interface CustomSyncMode {
  id: string;
  label: string;
  description: string;
  builtIn: boolean;
  steps: CustomSyncStep[];
}

export interface SocialTimetableCache {
  identity: {
    handle: string;
    displayName: string;
    publishedAt: string;
    semesterId: string;
  };
  visibility: "full" | "coarse";
  stale: boolean;
  busyMap: BusyMap;
}

export interface SocialGroupMember {
  handle: string;
  name: string;
  role?: string;
}

export interface SocialGroup {
  id: string;
  name: string;
  members: SocialGroupMember[];
  createdAt: string;
}

export interface CircularItem {
  name: string;
  url?: string;
  date?: string;
  children?: CircularItem[];
}

export interface CircularsResponse {
  success: boolean;
  title: string;
  circulars: CircularItem[];
}

/** A table row from a VTOP form page (GenericApiView): string cells keyed by header. */
export type VtopFormTable = {
  caption?: string;
  headers?: string[];
  rows?: Record<string, string>[];
  [key: string]: unknown;
};

/** A select option in a VTOP form field. */
export type VtopFormSelectOption = {
  text?: string;
  value?: string;
  [key: string]: unknown;
};

/** A select field in a VTOP form page, with nested child fields per option. */
export type VtopFormField = {
  label?: string;
  type?: string;
  selectOptions?: Record<string, VtopFormSelectOption[]>;
  children?: Record<string, VtopFormField>;
  [key: string]: unknown;
};

export interface RegistrationScheduleResponse {
  success: boolean;
  title: string;
  selectOptions?: Record<string, VtopFormSelectOption[]>;
  tables?: VtopFormTable[];
  keyValuePairs?: {
    userName?: string;
    date?: string;
    fromTime?: string;
    toTime?: string;
    [key: string]: unknown;
  };
  formFields?: Record<string, VtopFormField>;
  hiddenFields?: Record<string, unknown>;
  messages?: { warning?: string; error?: string; success?: string; [key: string]: unknown };
}

export interface FFCSFeedbackStatusResponse {
  success: boolean;
  semesterId: string;
  title: string;
  semesters: Array<{
    semesterId?: string;
    semesterName?: string;
    midSemester?: string;
    teeSemester?: string;
    [key: string]: unknown;
  }>;
  feedbackTable: Array<{
    feedbackType: string;
    midSemester: string;
    teeSemester: string;
  }>;
}

export interface CourseCompletionResponse {
  success: boolean;
  semesters: Record<string, unknown>;
}

export interface GitHubChangelogCache {
  commits: Array<{
    sha: string;
    commit: {
      message: string;
      author: { name: string; date: string };
    };
    html_url: string;
  }>;
  fetchedAt: number;
}

/** One legacy `customHomework` entry (migrated once into real tasks by `migrateCustomHomework`). */
export interface LegacyHomeworkEntry {
  text?: string;
  courseName?: string;
  dueDate?: string;
  [key: string]: unknown;
}

/** The `grades` cache: `adaptUnifiedGradesResponse`'s legacy summary shape. */
export interface GradesSummary {
  effectiveGrades: Array<Record<string, unknown>>;
  curriculum: unknown;
  cgpa: Record<string, unknown>;
  success?: boolean;
  [key: string]: unknown;
}

/** `wastedODsTracker[date][courseCode]` — written when a Present day flips to OD. */
export interface WastedODRecord {
  courseTitle: string;
  type?: string;
  slotName?: string;
  status: "wasted" | "recovered" | string;
  [key: string]: unknown;
}
export type WastedODsTracker = Record<string, Record<string, WastedODRecord>>;

/**
 * `cache_ffcs_feedback`: the FFCS `feedback` payload (MidSem/EndSem sections
 * shown in the Dashboard badge), stored verbatim from the API response.
 */
export interface FFCSFeedbackCache {
  MidSem?: Record<string, unknown>;
  EndSem?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * `hostel`: the VTOP `hostel` endpoint response, persisted verbatim and
 * held in `hostelDataAtom` as an untyped object. `isHosteller: false`
 * short-circuits the fetch, so the stored value is the raw API body.
 */
export type HostelData = Record<string, unknown>;

/**
 * `qcmData`: the QCM endpoint payload — per-semester tables of course rows,
 * plus a top-level `data` alias for the same map.
 */
export interface QcmSemesterData {
  tables?: Array<{
    caption?: string;
    headers?: string[];
    rows?: Record<string, string>[];
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}
export interface QcmData {
  data?: Record<string, QcmSemesterData>;
  [key: string]: unknown;
}

export interface CredentialVaultSession {
  activeSessionId: string;
  unlockedAt: number;
  expiresAt: number;
}

// ============================================================================
// LocalStorage Schema Registry
// ============================================================================

/**
 * Static mapping of fixed known keys in localStorage to their parsed values.
 */
export interface StaticLocalStorageSchema {
  // Auth & Identity
  IDs: string;
  username: string;
  password: string;
  profile: StudentProfile;
  cache_whoami: WhoAmIResponse;
  friendlyName: string;
  profileImages: Record<string, string>;
  demoMode: "true" | "false";
  amaze_oidc_id_token: string;
  amaze_oidc_access_token: string;
  cred_vault_session: CredentialVaultSession;
  cache_credentials: WhoAmIResponse;

  // Academics & Records
  attendance: AttendanceStorageData;
  schedule: ExamScheduleStorageData;
  marks: MarksCourseItem[];
  marksFrozenV1: string[];
  marksTokensV1: Record<string, string>;
  marksStats: CohortMarksStats;
  marksSyncBackfillV1: "true" | "false";
  marksSyncBackfillV2: "true" | "false";
  allGrades: AllGradesRes;
  allgradesdata: AllGradesRes;
  allGradesData: AllGradesRes;
  grades: GradesSummary;
  "cache_course-completion": CourseCompletionResponse;
  wastedODsTracker: WastedODsTracker;
  notesTracker: Record<string, Record<string, boolean>>;
  uniCC_notes_tracker: Record<string, Record<string, boolean>>;
  uni_cc_gpa_goal: { target: number } | number | string;
  saturday_timetable_override: string;
  course_dashboard_target: string;
  course_dashboard_tab: string;

  // FFCS
  ffcs_settings: FFCSSettings;
  ffcs_courseLocks: FFCSCourseLock[];
  ffcs_layout_mode: "guided" | "modern" | "classic";
  ffcs_dismiss_faculty_guide: "true" | "false";
  ffcs_friendGroups: FriendGroup[];
  ffcs_timetables: TimetableState[];
  ffcs_activeTimetableId: string;
  ffcs_dashboard_widgets: string[];
  ffcs_raw_courses: ParsedCourse[];
  cache_ffcs_feedback_status: FFCSFeedbackStatusResponse;
  cache_ffcs_feedback: FFCSFeedbackCache;

  // Social & Friends
  social_groups_v1: SocialGroup[];
  friends_schedules: Record<string, unknown>;
  friend_finder_source: string;

  // Campus Services
  cabshare_local_trips: CabShareTrip[];
  cabshare_user: CabShareUser;
  cache_buses: BusRoute[];
  transportData: TransportData;
  busPromptDismissed: "true" | "false";
  "cache_payment-receipts": PaymentReceiptsData;
  payments_receipts: PaymentReceiptsData;
  uni_cc_payment_receipts: PaymentReceiptsData;
  cache_wallet: PaymentWalletData;
  payments_wallet: PaymentWalletData;
  uni_cc_wallet: PaymentWalletData;
  payments_dues: PaymentsDuesData;
  uni_cc_payments_dues: PaymentsDuesData;
  cache_payments: PaymentsDuesData;
  registeredEvents: EventHubRegistration[];
  hostel: HostelData;
  cache_circulars: CircularsResponse;
  cache_registration_schedule: RegistrationScheduleResponse;
  "cache_registration-schedule": RegistrationScheduleResponse;
  cache_library_due: LibraryDueResponse;
  cache_acknowledgement: Record<string, unknown>;
  cache_ept_schedule: Record<string, unknown>;

  // System & Settings
  theme: "light" | "dark" | "system";
  has_selected_interface: "true" | "false";
  ph_debug: "true" | "false";
  "app-icon": string;
  "calendar-active-index": string | number;
  activityTree: number[];
  settings: Settings;
  amazecc_api_pref: string;
  amazecc_custom_api_url: string;
  amazecc_active_api_url: string;
  amazecc_feedback_email: string;
  amazecc_feedback_personal_email: string;
  amazecc_support_tickets: SupportTicket[];
  sync_custom_modes_v1: CustomSyncMode[];
  github_changelog_cache: GitHubChangelogCache;
  hasSeenPushPrompt: "true" | "false";
  push_prompt_dismissed: "true" | "false";
  /** Semester ID the "switch to the latest semester" sheet was declined for. */
  latest_semester_prompt_declined: string;
  lastPushPromptTimestamp: string;
  pwaInstallCardDismissed: "true" | "false";
  customHomework: LegacyHomeworkEntry[];
  lastSeenCommitHash: string;
  lastSeenSurveyDate: string;
  fresherWelcomeDismissed: "true" | "false";
  introDone: "true" | "false";
  paperScannerSettings: ScannerSettings;
  faculty_schedule_target_name: string;
  faculty_schedule_target_erp: string;
  faculty_schedule_source: string;

  // Third Party Integrations
  koha_card: string;
  koha_password: string;
  koha_patron_pages: PatronPages;
  moodle_username: string;
  moodle_password: string;
  moodleData: RawMoodleAssignment[];
  vitol_username: string;
  vitol_password: string;
  vitol_site: string;
  qcmData: QcmData;

  // Unified Domain Models (Direct Local Storage Persistence)
  amz_unified_identity: UnifiedUserIdentity;
  amz_unified_academics: UnifiedSemesterAcademics;
  amz_unified_marks: UnifiedSemesterMarks;
  amz_unified_campus: UnifiedCampusServices;
  amz_unified_events: UnifiedEventsAndNotices;
  amz_unified_settings: UnifiedAppSettings;
}

/**
 * Dynamic pattern keys in localStorage.
 */
export type DynamicStoragePattern =
  | `frozen_att_${string}`
  | `frozen_marks_${string}`
  | `social_identity_v1_${string}`
  | `social_peers_v1_${string}`
  | `social_peer_tt_v1_${string}`
  | `social_grants_v1_${string}`
  | `ffcs_raw_courses_${string}`
  | `amaze_friend_finder_cache_${string}`
  | `seenSurvey_${string}`
  | `intro_song_${string}`;

export type LocalStorageKey = keyof StaticLocalStorageSchema | DynamicStoragePattern | string;

/**
 * Resolves the typed parsed value for any storage key.
 */
export type StorageValue<K extends string> = K extends keyof StaticLocalStorageSchema
  ? StaticLocalStorageSchema[K]
  : K extends `frozen_att_${string}`
    ? AttendanceStorageData
    : K extends `frozen_marks_${string}`
      ? MarksCourseItem[]
      : K extends `social_identity_v1_${string}`
        ? SocialIdentity
        : K extends `social_peers_v1_${string}`
          ? SocialPeer[]
          : K extends `social_peer_tt_v1_${string}`
            ? SocialTimetableCache
            : K extends `social_grants_v1_${string}`
              ? SocialStoredGrant[]
              : K extends `ffcs_raw_courses_${string}`
                ? ParsedCourse[]
                : K extends `seenSurvey_${string}`
                  ? "true" | "false"
                  : unknown;
