/**
 * The pages that used to be sub-tabs of the Attendance tab.
 *
 * The Attendance tab no longer exists as a top-level page: each of these is a
 * top-level tab of its own, and the old `activeAttendanceSubTabAtom` mirrors
 * whichever one is active for readers that still show the current sub-page.
 */
export const ATTENDANCE_PAGE_TABS = ["calendar", "od", "circulars", "predictor"] as const;

export type AttendancePageTab = (typeof ATTENDANCE_PAGE_TABS)[number];
