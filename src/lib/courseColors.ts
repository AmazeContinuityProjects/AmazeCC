/**
 * Course colours, brand version.
 *
 * Courses store a colour *key* (a legacy Tailwind class such as "bg-blue-600",
 * also saved in FFCS plans and backups), so the keys must not change. This maps
 * each key to a distinct brand colour at display time. Without it, the brand
 * bridge turned blue/indigo/purple/violet/sky all into the same teal and every
 * course looked alike.
 *
 * Fills pair with either ink or cream text for contrast.
 */

type CourseColour = { cls: string; hex: string };

const INK = "text-obsidian";
const CREAM = "text-cream";

const PALETTE: Record<string, CourseColour> = {
  "bg-blue-600": { cls: `bg-[#004643] ${CREAM}`, hex: "#004643" }, // brand teal
  "bg-purple-600": { cls: `bg-(--course-deep-blue) ${CREAM}`, hex: "#3465A3" }, // deep blue
  "bg-emerald-500": { cls: `bg-[#9ED9B5] ${INK}`, hex: "#9ED9B5" }, // mint
  "bg-red-600": { cls: `bg-[#8FA8E0] ${INK}`, hex: "#8FA8E0" }, // periwinkle (was orange #E66A2C: read as danger)
  "bg-amber-500": { cls: `bg-[#F9BC60] ${INK}`, hex: "#F9BC60" }, // ochre
  "bg-pink-500": { cls: `bg-[#F2A7B5] ${INK}`, hex: "#F2A7B5" }, // pink
  "bg-indigo-600": { cls: `bg-[#3F8F84] ${INK}`, hex: "#3F8F84" }, // mid teal
  "bg-teal-500": { cls: `bg-[#ABD1C6] ${INK}`, hex: "#ABD1C6" }, // sage
  "bg-orange-500": { cls: `bg-[#F4A259] ${INK}`, hex: "#F4A259" }, // apricot
  "bg-cyan-600": { cls: `bg-[#7FC4C9] ${INK}`, hex: "#7FC4C9" }, // sea
  "bg-fuchsia-500": { cls: `bg-[#D9A3C7] ${INK}`, hex: "#D9A3C7" }, // rose clay
  "bg-lime-500": { cls: `bg-[#C8D96F] ${INK}`, hex: "#C8D96F" }, // lime
  "bg-rose-600": { cls: `bg-[#B08D5E] ${INK}`, hex: "#B08D5E" }, // caramel (was brick #C9553D, read as danger)
  "bg-violet-600": { cls: `bg-(--course-purple) ${INK}`, hex: "#C3A0E7" }, // purple
  "bg-sky-500": { cls: `bg-(--course-light-blue) ${INK}`, hex: "#A4D5F5" }, // light blue
  "bg-yellow-500": { cls: `bg-[#F2D06B] ${INK}`, hex: "#F2D06B" }, // butter
  "bg-green-600": { cls: `bg-[#5FA36F] ${INK}`, hex: "#5FA36F" }, // leaf
  "bg-magenta-500": { cls: `bg-[#E58FA8] ${INK}`, hex: "#E58FA8" }, // blush
};

const FALLBACK = PALETTE["bg-blue-600"];

/** Brand fill + readable text for a stored course colour key (or a raw hex). */
export function courseColorClass(key: string | null | undefined): string {
  if (!key) return FALLBACK.cls;
  if (key.startsWith("#")) return `${INK}`;
  return PALETTE[key]?.cls ?? FALLBACK.cls;
}

/** Brand hex for a stored course colour key (keeps raw hex values). */
export function courseColorHex(key: string | null | undefined): string {
  if (!key) return FALLBACK.hex;
  if (key.startsWith("#")) return key;
  return PALETTE[key]?.hex ?? FALLBACK.hex;
}

export const COURSE_COLOR_KEYS = Object.keys(PALETTE);

/**
 * A soft accent per course: the stripe on Home's class cards, the bar on
 * Academics rows and the tint on the skip predictor.
 *
 * Team feedback: "too many subs have the same shade green", keep 7-8 pastels.
 * Hashing codes into a palette let two courses collide, and three of the old
 * ten were greens. Now there are eight well-separated hues, handed out in
 * course-code order over the semester's courses (`useCourseAccents`), so up
 * to eight courses never share one. The order is stable: the same list of
 * courses gives the same colours on every screen and after a re-sync.
 * Mid-light colours only, so a thin stripe reads on cream, dark teal and black.
 * For subtle marks (an edge stripe), not for fills behind text.
 */
export const COURSE_ACCENTS = [
  // ARIZA's eight pastels (team review 2026-12-20). Grey is last, so only an
  // eighth course gets it: grey otherwise reads as "ignore this".
  "#66C5CC", // teal
  "#F6CF71", // yellow
  "#F89C74", // peach
  "#DCB0F2", // lilac
  "#87C55F", // green
  "#9EB9F3", // periwinkle
  "#FE88B1", // pink
  "#B3B3B3", // grey
] as const;

let assigned = new Map<string, string>();
let assignedKey = "";

/**
 * Course code without its component, so a theory and its lab share a colour:
 * "BACSE202(L)" → "BACSE202", and VIT's "BCSE202L" (theory) / "BCSE202P"
 * (lab) → "BCSE202" (team review: labs came out a different colour).
 */
export function courseBaseCode(code: string | null | undefined): string {
  return String(code ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s*\((T|L|P|E|TH|LO|ETH|ELA|EPJ)\)$/, "")
    .replace(/^([A-Z]{2,6}\d{3,4})[LPEJN]$/, "$1");
}
const norm = courseBaseCode;

/**
 * Give each of these courses its own accent, in code order. Call it with the
 * semester's full course list before rendering rows (Home, Academics and the
 * skip predictor do); it is cheap and does nothing when the list is unchanged.
 */
export function assignCourseAccents(codes: Iterable<string | null | undefined>): void {
  const list = Array.from(new Set(Array.from(codes, norm).filter(Boolean))).sort();
  const key = list.join("|");
  if (key === assignedKey) return;
  assignedKey = key;
  assigned = new Map(list.map((c, i) => [c, COURSE_ACCENTS[i % COURSE_ACCENTS.length]]));
}

export function courseAccent(code: string | null | undefined): string {
  const key = norm(code);
  if (!key) return COURSE_ACCENTS[0];
  const known = assigned.get(key);
  if (known) return known;
  // A course outside the assigned list (FFCS planner, another semester).
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return COURSE_ACCENTS[h % COURSE_ACCENTS.length];
}

/** Ink or cream text for a coloured fill, by luminance (WCAG relative luminance). */
export function inkOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#001e1d";
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  // Contrast with ink (L 0.011) vs cream (L 0.98): pick the larger.
  return (L + 0.05) / (0.011 + 0.05) >= (0.98 + 0.05) / (L + 0.05) ? "#001e1d" : "#fffdf8";
}
