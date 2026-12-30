export type courseItem = {
  slNo: string;
  course: string;
  courseCode: string;
  LTPJC: string;
  category: string;
  classId: string;
  slotVenue: string;
  facultyDetails: string;
};

type detailed = {
  date: string;
  status: string;
};

export type attendanceItem = {
  slNo: string | null;
  courseCode: string;
  courseTitle: string;
  courseType: string | null;
  slotName: string;
  faculty: string | null;
  registrationDate: string | null;
  attendanceDate: string | null;
  attendedClasses: number | null;
  totalClasses: number | null;
  attendancePercentage: string | null;
  viewLink: string | detailed[] | null;
  classId?: string | null;
  credits?: string | null;
  slotVenue?: string | null;
  category?: string | null;
};

export type BioMetricPunch = {
  venue: string;
  time: string;
  status: string;
};

export type BioMetricItem = {
  date: string;
  biometric: BioMetricPunch[];
};

export type attendanceRes = {
  semesterId?: string;
  /** The API returns `semester` inside attRes; `semesterId` is kept for older cached payloads. */
  semester?: string;
  attendance?: attendanceItem[];
  BioMetricData?: BioMetricItem[];
  error?: string;
};

type ODEntry = {
  title: string;
  type: "LAB" | "TH";
  hours: number;
};

type ODListItem = {
  date: string;
  courses: ODEntry[];
  total: number;
};

type ODListRaw = {
  [date: string]: ODEntry[];
};
