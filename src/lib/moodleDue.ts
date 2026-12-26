const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * When a Moodle assignment is due. Moodle writes "Friday, 26 December 2026,
 * 11:59 PM", which some browsers cannot read as a date by themselves.
 */
export function moodleDue(item: {
  due?: unknown;
  dueDate?: unknown;
  day?: unknown;
  month?: unknown;
  year?: unknown;
}): Date | null {
  const text = String(item?.due || item?.dueDate || "").trim();
  const m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})(?:\D+(\d{1,2}):(\d{2})\s*([AP]M)?)?/i.exec(text);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  if (m && month >= 0) {
    // A day without a time runs to its end.
    let h = m[4] ? Number(m[4]) : 23;
    const min = m[4] ? Number(m[5]) : 59;
    if (m[6]?.toUpperCase() === "PM" && h !== 12) h += 12;
    if (m[6]?.toUpperCase() === "AM" && h === 12) h = 0;
    return new Date(Number(m[3]), month, Number(m[1]), h, min);
  }
  if (text) {
    const d = new Date(text);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const [y, mo, d] = [item?.year, item?.month, item?.day].map(Number);
  return y && mo && d ? new Date(y, mo - 1, d, 23, 59) : null;
}

/** "BCSE203E/Web Programming/DA 1" → title "DA 1", course "Web Programming". */
export function moodleName(name: unknown): { title: string; course: string } {
  const parts = String(name ?? "")
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) return { title: parts.slice(2).join(" / "), course: parts[1] };
  if (parts.length === 2) return { title: parts[1], course: parts[0] };
  return { title: parts[0] ?? "", course: "" };
}
