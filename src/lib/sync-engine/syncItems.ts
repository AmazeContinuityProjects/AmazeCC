/** What a sync can get, in students' words. Items for removed pages and combined requests are left out. */
export interface SyncItem {
  op: string;
  label: string;
}

export const SYNC_GROUPS: readonly { name: string; items: readonly SyncItem[] }[] = [
  {
    name: "Classes",
    items: [
      { op: "attendanceMarks", label: "Attendance & marks" },
      { op: "marksStats", label: "Class averages" },
      { op: "ffcs", label: "Exams & FFCS" },
      { op: "lms", label: "Moodle" },
      { op: "coursePage", label: "Course pages" },
      { op: "calendar", label: "Calendar" },
      { op: "officialOd", label: "Official OD" },
    ],
  },
  {
    name: "Results",
    items: [
      { op: "grades", label: "CGPA & grades" },
      { op: "all-grades", label: "Grade history" },
      { op: "pastAttendance", label: "Past semesters" },
      { op: "curriculum", label: "Curriculum" },
    ],
  },
  {
    name: "Campus",
    items: [
      { op: "hostel", label: "Hostel & mess" },
      { op: "circulars", label: "Circulars" },
      { op: "buses", label: "Bus routes" },
      { op: "transport", label: "My bus" },
      { op: "events", label: "Registered events" },
      { op: "social", label: "Friends & groups" },
    ],
  },
  {
    name: "About you",
    items: [
      { op: "whoami", label: "Profile" },
      { op: "bulk", label: "Registration & fees" },
      { op: "fresher", label: "Fresher details" },
    ],
  },
];

export const SYNC_ITEMS: readonly SyncItem[] = SYNC_GROUPS.flatMap((g) => g.items);
