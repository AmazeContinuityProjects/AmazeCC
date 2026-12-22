/**
 * What a sync changed.
 *
 * A snapshot of the data students care about (attendance counts, posted
 * marks, letter grades, CGPA) is taken when a sync starts and compared with
 * the saved data when it ends. The result drives the "What's new" sheet and
 * the sync log. Pure functions: the session takes the snapshots.
 */
import { storage } from "@/lib/storage";

export type ChangeItem =
  | { kind: "mark"; course: string; title: string; scored: string; max: string }
  | { kind: "markChanged"; course: string; title: string; from: string; to: string; max: string }
  | {
      kind: "attendance";
      course: string;
      present: number;
      absent: number;
      percent: number | null;
    }
  | { kind: "grade"; course: string; grade: string; term: string }
  | { kind: "cgpa"; from: string; to: string };

export type SyncChanges = {
  /** First data for this semester: nothing to compare against. */
  firstSync: boolean;
  items: ChangeItem[];
};

type AttendanceEntry = { course: string; attended: number; total: number };
type MarkEntry = { course: string; title: string; scored: string; max: string };
type GradeEntry = { course: string; grade: string; term: string };

export type DataSnapshot = {
  semester: string | null;
  attendance: Record<string, AttendanceEntry>;
  marks: Record<string, MarkEntry>;
  grades: Record<string, GradeEntry>;
  cgpa: string | null;
};

const clean = (v: unknown) => String(v ?? "").trim();
const posted = (v: unknown) => {
  const s = clean(v);
  return s !== "" && s !== "-" && Number.isFinite(Number(s));
};

/** Reads the saved data into a compact, comparable form. */
export function takeSnapshot(): DataSnapshot {
  const snap: DataSnapshot = { semester: null, attendance: {}, marks: {}, grades: {}, cgpa: null };
  try {
    const att = storage.attendance.get();
    snap.semester = clean(att?.semester ?? att?.semesterId) || null;
    for (const a of att?.attendance ?? []) {
      const key = `${clean(a.courseCode)}|${clean(a.courseType || a.slotName)}`;
      snap.attendance[key] = {
        course: clean(a.courseTitle) || clean(a.courseCode),
        attended: Number(a.attendedClasses ?? 0) || 0,
        total: Number(a.totalClasses ?? 0) || 0,
      };
    }
  } catch {
    /* unreadable storage: compare what we can */
  }
  try {
    const marks = storage.marks.get();
    for (const c of marks?.courses ?? []) {
      for (const asm of c.assessments ?? []) {
        if (!posted(asm.scoredMark)) continue;
        const key = `${clean(c.courseCode)}|${clean(c.courseType)}|${clean(asm.title)}`;
        snap.marks[key] = {
          course: clean(c.courseTitle) || clean(c.courseCode),
          title: clean(asm.title),
          scored: clean(asm.scoredMark),
          max: clean(asm.maxMark),
        };
      }
    }
    const cgpa = clean((marks?.cgpa as { cgpa?: unknown } | undefined)?.cgpa);
    snap.cgpa = cgpa || null;
  } catch {
    /* as above */
  }
  try {
    const all = storage.allGrades.get() as { grades?: Record<string, { grades?: unknown[] } | null> } | null;
    for (const [term, entry] of Object.entries(all?.grades ?? {})) {
      for (const g of (entry?.grades ?? []) as { courseCode?: string; courseTitle?: string; grade?: string }[]) {
        const grade = clean(g.grade).toUpperCase();
        if (!grade) continue;
        snap.grades[`${term}|${clean(g.courseCode)}`] = {
          course: clean(g.courseTitle) || clean(g.courseCode),
          grade,
          term,
        };
      }
    }
  } catch {
    /* as above */
  }
  return snap;
}

/** What changed between two snapshots. */
export function diffSnapshots(before: DataSnapshot, after: DataSnapshot): SyncChanges {
  const hadData = Object.keys(before.attendance).length > 0 || Object.keys(before.marks).length > 0;
  const switched = !!before.semester && !!after.semester && before.semester !== after.semester;
  if (!hadData || switched) return { firstSync: true, items: [] };

  const items: ChangeItem[] = [];

  for (const [key, m] of Object.entries(after.marks)) {
    const was = before.marks[key];
    if (!was) items.push({ kind: "mark", course: m.course, title: m.title, scored: m.scored, max: m.max });
    else if (Number(was.scored) !== Number(m.scored))
      items.push({ kind: "markChanged", course: m.course, title: m.title, from: was.scored, to: m.scored, max: m.max });
  }

  for (const [key, a] of Object.entries(after.attendance)) {
    const was = before.attendance[key];
    if (!was) continue;
    const dt = a.total - was.total;
    const da = a.attended - was.attended;
    if (dt === 0 && da === 0) continue;
    items.push({
      kind: "attendance",
      course: a.course,
      present: Math.max(0, da),
      absent: Math.max(0, dt - da),
      percent: a.total > 0 ? Math.round((a.attended / a.total) * 1000) / 10 : null,
    });
  }

  for (const [key, g] of Object.entries(after.grades)) {
    if (!before.grades[key]) items.push({ kind: "grade", course: g.course, grade: g.grade, term: g.term });
  }

  if (before.cgpa && after.cgpa && Number(before.cgpa) !== Number(after.cgpa)) {
    items.push({ kind: "cgpa", from: before.cgpa, to: after.cgpa });
  }

  return { firstSync: false, items };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One short line for the sync toast and the log, e.g. "2 new marks · attendance in 3 courses". */
export function summarizeChanges(changes: SyncChanges | null | undefined): string {
  if (!changes) return "";
  if (changes.firstSync) return "Your data is in";
  const marks = changes.items.filter((i) => i.kind === "mark").length;
  const revised = changes.items.filter((i) => i.kind === "markChanged").length;
  const att = changes.items.filter((i) => i.kind === "attendance").length;
  const grades = changes.items.filter((i) => i.kind === "grade").length;
  const cgpa = changes.items.find((i) => i.kind === "cgpa");
  const parts: string[] = [];
  if (marks) parts.push(plural(marks, "new mark"));
  if (revised) parts.push(plural(revised, "mark changed", "marks changed"));
  if (att) parts.push(`attendance in ${plural(att, "course")}`);
  if (grades) parts.push(plural(grades, "new grade"));
  if (cgpa && cgpa.kind === "cgpa") parts.push(`CGPA ${cgpa.to}`);
  return parts.length ? parts.join(" · ") : "No changes since last sync";
}

/** One readable line per change, for the "What's new" sheet. */
export function describeChange(item: ChangeItem): { title: string; detail: string } {
  switch (item.kind) {
    case "mark":
      return { title: item.course, detail: `${item.title}: ${item.scored}${item.max ? `/${item.max}` : ""}` };
    case "markChanged":
      return {
        title: item.course,
        detail: `${item.title}: ${item.from} → ${item.to}${item.max ? `/${item.max}` : ""}`,
      };
    case "attendance": {
      const bits = [
        item.present ? `${plural(item.present, "class", "classes")} present` : "",
        item.absent ? `${item.absent} absent` : "",
      ].filter(Boolean);
      return {
        title: item.course,
        detail: `${bits.join(", ") || "Updated"}${item.percent !== null ? ` · now ${item.percent}%` : ""}`,
      };
    }
    case "grade":
      return { title: item.course, detail: `Grade ${item.grade}` };
    case "cgpa":
      return { title: "CGPA", detail: `${item.from} → ${item.to}` };
  }
}
