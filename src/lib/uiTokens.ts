/**
 * Design tokens shared across the app's surfaces.
 *
 * Exactly three surface grammars (tile / list shell / list row) and one button
 * + chip style, so every screen speaks the same visual dialect.
 *
 * Colours are semantic tokens, not zinc steps. That is what makes the accent
 * colour picker reach them: `Main.tsx` repaints `--surface`, `--border-muted`,
 * `--text-heading` and friends on `documentElement` when the palette changes,
 * and anything reading a variable follows. Zinc steps now resolve to those same
 * variables via the `@theme inline` block in `globals.css`, so the ~95 files
 * still written in zinc also follow — but a token that names the variable is
 * legible about why it changes colour, and a zinc step is not.
 *
 * Kept free of any feature-specific import so pages (Libraries, OD hours, exam
 * schedule, …) can all speak the same visual dialect.
 */

import { GRADE_HEX } from "@/lib/gradeColors";

/**
 * The shared tile surface. Every "card" in the app is this panel; only the
 * padding, layout and sizing utilities on top differ.
 *
 * The interior comes from the `.card-surface` class in `globals.css` — by
 * default the grade-insights card's gray on the course predictor (`--surface`
 * in light, the `--surface-secondary` gray step in dark, no blur), switchable
 * to the classic translucent zinc glass by the profile page's "Card look"
 * setting, which `Main.tsx` applies as `data-card-surface`. Colour tints (tone
 * badges, tone icon tiles, tinted cards) keep painting on top untouched, and
 * the class carries no radius/edge of its own.
 *
 * The outline is `--border-strong`, not `--border-muted`. On a near-white
 * `--surface` a `--border-muted` hairline is not readable as an edge at all, and
 * a tile with no edge is a tile with no shape — the card and the page behind it
 * read as one wash. `--border-strong` is the step that survives on white; see
 * the border-step override in `globals.css`.
 */
const TILE_SURFACE = "rounded-[24px] card-surface border border-border-strong dark:border-border shadow-xs";

export const TILE = `${TILE_SURFACE} p-4 sm:p-5 flex flex-col justify-between text-left relative overflow-hidden`;

/**
 * `TILE` plus the interaction affordance.
 *
 * This exact suffix was copy-pasted at every tile call site in Libraries and
 * Simplified Mobile Home. Extracted because the social landing has eleven
 * interactive tiles and a missed suffix reads as a dead surface.
 */
export const TILE_INTERACTIVE = `${TILE} transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer`;

/** The interaction affordance, separated so it can pair with any surface. */
const TILE_AFFORDANCE = "transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer";

/**
 * An interactive surface whose children sit in a ROW.
 *
 * `TILE` is a column: it ships `flex flex-col justify-between` so a label, a
 * value and a footer can be pushed apart. A row-shaped surface — a course pill,
 * a nav card, a list entry that is itself a button — must not use it. Appending
 * `flex items-center` to `TILE_INTERACTIVE` does not work, because `flex-col` and
 * `items-center` are different properties: the result is a column whose items
 * are centred, which is the bug this token exists to make impossible.
 *
 * Built on `TILE_CARD` (no flex at all) with the row direction stated outright,
 * so there is nothing to override.
 */
export const TILE_INTERACTIVE_ROW = `${TILE_SURFACE} p-3.5 sm:p-4 flex flex-row items-center justify-between gap-3 text-left relative overflow-hidden ${TILE_AFFORDANCE}`;

/**
 * Same surface as `TILE`, but children stay in normal document flow.
 *
 * Deliberately no `flex flex-col justify-between` and no `relative`: the cards
 * that used this recipe stack plain sections, so adding the column flex (or a
 * containing block) would change their layout.
 */
export const TILE_CARD = `${TILE_SURFACE} p-4 sm:p-5 overflow-hidden`;

/** The boxed search input, shared by the Libraries catalog and Social people search. */
export const SEARCH_FIELD =
  "w-full px-4 py-2.5 rounded-2xl bg-surface dark:bg-surface-secondary border border-border-strong dark:border-border text-sm font-bold text-text-heading dark:text-text-heading placeholder:text-text-muted placeholder:font-medium focus:outline-none focus:border-border-strong";

export const LIST_SHELL =
  "overflow-hidden rounded-2xl card-surface border border-border-strong dark:border-border shadow-xs divide-y divide-border-muted dark:divide-border/70";

export const LIST_ROW =
  "w-full flex items-center gap-3 py-3 px-4 text-left transition-colors hover:bg-surface-secondary dark:hover:bg-surface-hover/40";

export const CHIP =
  "text-xs font-extrabold uppercase px-2 py-0.5 rounded-md bg-surface-tertiary dark:bg-surface-secondary text-text-secondary dark:text-text-muted border border-border-muted dark:border-border";

export const SECTION_CHIP = CHIP;

export const ICON_BUTTON =
  "p-2.5 rounded-xl bg-surface-tertiary hover:bg-border-muted dark:bg-surface dark:hover:bg-surface-hover border border-border-muted dark:border-border text-text-primary dark:text-text-primary transition-all active:scale-95 cursor-pointer shadow-2xs shrink-0";

/**
 * Active/inactive segmented-control segments.
 *
 * `SEG_ACTIVE` deliberately carries no text colour: the accent colour is the
 * caller's choice, and baking it in would leave two competing `text-*` classes
 * for the cascade to arbitrate. (The dark surface is `--surface`, which is what
 * all nine segmented controls in the app already use.)
 */
export const SEG_ACTIVE = "bg-white dark:bg-surface shadow-2xs font-extrabold";
export const SEG_IDLE = "text-text-secondary dark:text-text-muted hover:text-text-heading dark:hover:text-text-heading";

/**
 * Pill tone recipes: `bg-<c>-500/10 border-<c>-500/20 text-<c>-600 dark:text-<c>-400`
 *
 * The semantic hues (`red`, `amber`, `emerald`, `violet`, `cyan`) stay fixed on
 * purpose: a "3 absences" badge has to read as red whatever the accent is, and
 * letting the picker repaint it would destroy the meaning. The accent family
 * (`indigo`, `sky`, `blue`) is remapped to `--theme-accent` by the block at the
 * top of `globals.css`, so those follow the picker. `zinc` is neutral and reads
 * the surface tokens.
 */
export const TONE_BADGE: Record<string, string> = {
  red: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  indigo:
    "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/50 dark:border-indigo-800/40",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
  cyan: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
  zinc: "bg-surface-secondary text-text-secondary dark:text-text-muted border-border-muted",
  s: `bg-[${GRADE_HEX.S}]/10 text-[${GRADE_HEX.S}] border-[${GRADE_HEX.S}]/20`,
  a: `bg-[${GRADE_HEX.A}]/10 text-[${GRADE_HEX.A}] border-[${GRADE_HEX.A}]/20`,
  b: `bg-[${GRADE_HEX.B}]/10 text-[${GRADE_HEX.B}] border-[${GRADE_HEX.B}]/20`,
  c: `bg-[${GRADE_HEX.C}]/10 text-[${GRADE_HEX.C}] border-[${GRADE_HEX.C}]/20`,
  d: `bg-[${GRADE_HEX.D}]/10 text-[${GRADE_HEX.D}] border-[${GRADE_HEX.D}]/20`,
  e: `bg-[${GRADE_HEX.E}]/10 text-[${GRADE_HEX.E}] border-[${GRADE_HEX.E}]/20`,
  f: `bg-[${GRADE_HEX.F}]/10 text-[${GRADE_HEX.F}] border-[${GRADE_HEX.F}]/20`,
};

export const TONE_TEXT: Record<string, string> = {
  red: "text-red-600 dark:text-red-400",
  amber: "text-amber-600 dark:text-amber-400",
  emerald: "text-emerald-600 dark:text-emerald-400",
  blue: "text-blue-600 dark:text-blue-400",
  indigo: "text-indigo-600 dark:text-indigo-400",
  sky: "text-sky-600 dark:text-sky-400",
  violet: "text-violet-600 dark:text-violet-400",
  cyan: "text-cyan-600 dark:text-cyan-400",
  zinc: "text-text-secondary dark:text-text-muted",
  s: `text-[${GRADE_HEX.S}]`,
  a: `text-[${GRADE_HEX.A}]`,
  b: `text-[${GRADE_HEX.B}]`,
  c: `text-[${GRADE_HEX.C}]`,
  d: `text-[${GRADE_HEX.D}]`,
  e: `text-[${GRADE_HEX.E}]`,
  f: `text-[${GRADE_HEX.F}]`,
};

export const TONE_ICON_TILE: Record<string, string> = {
  sky: "bg-sky-500/10 border-sky-500/20 text-sky-600 dark:text-sky-400",
  blue: "bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400",
  emerald: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400",
  violet: "bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400",
  red: "bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400",
  indigo: "bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400",
  // Neutral well, for an icon that identifies a destination rather than a state
  // (a repository, a brand mark). `TONE_BADGE.zinc` reads the surface tokens;
  // this one stays a fixed step so it still reads as a tile on both surfaces.
  zinc: "bg-zinc-500/10 border-zinc-500/20 text-zinc-600 dark:text-zinc-300",
  s: `bg-[${GRADE_HEX.S}]/10 border-[${GRADE_HEX.S}]/20 text-[${GRADE_HEX.S}]`,
  a: `bg-[${GRADE_HEX.A}]/10 border-[${GRADE_HEX.A}]/20 text-[${GRADE_HEX.A}]`,
  b: `bg-[${GRADE_HEX.B}]/10 border-[${GRADE_HEX.B}]/20 text-[${GRADE_HEX.B}]`,
  c: `bg-[${GRADE_HEX.C}]/10 border-[${GRADE_HEX.C}]/20 text-[${GRADE_HEX.C}]`,
  d: `bg-[${GRADE_HEX.D}]/10 border-[${GRADE_HEX.D}]/20 text-[${GRADE_HEX.D}]`,
  e: `bg-[${GRADE_HEX.E}]/10 border-[${GRADE_HEX.E}]/20 text-[${GRADE_HEX.E}]`,
  f: `bg-[${GRADE_HEX.F}]/10 border-[${GRADE_HEX.F}]/20 text-[${GRADE_HEX.F}]`,
};

export const EMPTY_STATE =
  "p-8 rounded-[28px] border border-dashed border-border-strong dark:border-border text-center";

export const FIELD_INPUT =
  "w-full px-4 py-2.5 rounded-2xl bg-surface dark:bg-surface-secondary border border-border-strong dark:border-border text-sm font-bold text-text-heading dark:text-text-heading placeholder:text-text-muted placeholder:font-medium focus:outline-none focus:border-border-strong";

/**
 * Size and surface for the `OptionPicker` trigger (shared/primitives).
 *
 * `OptionPicker` puts `className` on its own wrapper `div` and renders the
 * trigger as that div's first child, so the trigger's hard-coded chrome
 * (`h-9 rounded-md border-input bg-transparent`) has to be overridden through
 * the wrapper. `[&>button:first-child]` rather than `[&>div:first-child]`: the
 * trigger is a real `<button>`, and on the mobile path the component also renders
 * a modal `div` inside that same wrapper, which a `div` selector would catch.
 *
 * **Height and font size are deliberately not here.** Tailwind emits `h-*` in
 * ascending order, so a caller's `[&>button:first-child]:h-9` would be *beaten*
 * by an `h-10` set here no matter which came later in the class string — and
 * the trigger's label is a child with its own size, which a size on the button
 * cannot override anyway. `SelectField` takes a `size` prop for both.
 */
export const OPTION_PICKER_TRIGGER =
  "[&>button:first-child]:rounded-xl [&>button:first-child]:border-border-strong " +
  "dark:[&>button:first-child]:border-border [&>button:first-child]:bg-surface-secondary " +
  "dark:[&>button:first-child]:bg-background/50 [&>button:first-child]:font-bold " +
  "[&>button:first-child]:shadow-2xs [&>button:first-child]:focus-visible:ring-2 " +
  "[&>button:first-child]:focus-visible:ring-indigo-500 " +
  "[&>button:first-child_span]:font-bold [&>button:first-child_span]:text-text-heading " +
  "dark:[&>button:first-child_span]:text-text-heading";

/**
 * Trigger height, and the size of the label inside it.
 *
 * The label is a child of the button carrying its own `text-sm`, so its size has
 * to be set on the child or the button's size is simply ignored.
 */
const OPTION_PICKER_SIZE: Record<string, string> = {
  // Inline controls that sit in a header strip or a chip row.
  // `xs` and `auto` share the 12px label token with `selectField.test.tsx`,
  // which pins the exact class string; keep the two in sync.
  xs: "[&>button:first-child]:h-6 [&>button:first-child]:px-2 [&>button:first-child_span]:text-[12px]",
  sm: "[&>button:first-child]:h-7 [&>button:first-child]:px-2.5 [&>button:first-child_span]:text-xs",
  // Compact fields: the old `py-1.5` selects.
  md: "[&>button:first-child]:h-8 [&>button:first-child]:px-3 [&>button:first-child_span]:text-xs",
  lg: "[&>button:first-child]:h-11 [&>button:first-child]:px-4 [&>button:first-child_span]:text-sm",
  // The default: what the native `<select>`'s `py-3` used to give.
  xl: "[&>button:first-child]:h-10 [&>button:first-child]:px-3 [&>button:first-child_span]:text-sm",
  // A bare text link in a header — height has to collapse to the line box.
  auto: "[&>button:first-child]:h-auto [&>button:first-child]:p-0 [&>button:first-child_span]:text-[12px]",
};

export const optionPickerSize = (size: string): string => OPTION_PICKER_SIZE[size] ?? OPTION_PICKER_SIZE.xl;

/** Small ghost action used for secondary row/page actions (Libraries, dues). */
export const GHOST_BUTTON =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-tertiary dark:bg-surface-secondary text-text-secondary dark:text-text-muted hover:bg-border-muted dark:hover:bg-surface-hover transition-colors cursor-pointer shrink-0";

/* ------------------------------------------------------------------------- *
 * Shared interaction and type recipes (extracted from repeated call sites).
 * These are verbatim strings: swapping a hand-written recipe for one of these
 * tokens changes no pixel. The accent-family ring colours (`indigo`) are
 * remapped to `--theme-accent` by the block in globals.css, so the picker
 * keeps working. Semantic rings (emerald/red/amber/teal/info) stay local.
 * ------------------------------------------------------------------------- */

/** Keyboard focus affordance used by interactive elements across the app. */
export const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

/** Same affordance for a full-width row, where the ring must hug its edge. */
export const FOCUS_RING_INSET = `${FOCUS_RING} focus-visible:ring-inset`;

/** Offset suffix for rings that sit on raised controls rather than rows. */
export const FOCUS_RING_OFFSET = "focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * Visually identical to `text-xs text-zinc-500 dark:text-zinc-400`: under the
 * `@theme inline` chain zinc-500 resolves to `--text-secondary` and zinc-400 to
 * `--text-muted`. Prefer the semantic names so a palette change cannot desync.
 */
export const TEXT_CAPTION = "text-xs text-text-secondary dark:text-text-muted";

/** A copy block that yields space to a trailing control. */
export const TEXT_BLOCK = "min-w-0 flex-1";

/** Uppercase micro-label (the lighter zinc pair — not `TEXT_CAPTION`). */
export const MICRO_LABEL = "text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500";

/** Two-up stat/insight grid used on every dashboard-style page. */
export const STAT_GRID = "grid grid-cols-2 gap-3 sm:gap-4";

/** 40px tone-tinted icon well; pair with `TONE_ICON_TILE[tone]`. */
export const ICON_WELL = "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border";

/** A full-width, focusable list row button. */
export const LIST_ROW_BUTTON =
  "w-full flex items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-surface-secondary/60 " +
  FOCUS_RING_INSET;

/** The app's solid primary action; callers append size/disabled suffixes. */
export const PRIMARY_BUTTON =
  "inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-black text-white transition-colors hover:bg-indigo-700";

/** Status-pill chrome, paired with a `TONE_BADGE[tone]` value. */
export const BADGE_MD = "text-xs font-extrabold uppercase px-2 py-0.5 rounded-md border";
export const BADGE_SM = "text-xs font-extrabold uppercase px-1.5 py-0.5 rounded-md";

/** Search-field leading icon and trailing clear button geometry. */
export const SEARCH_ICON = "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400";

/** Spinner glyph inside loading buttons. */
export const SPINNER_ICON = "w-4 h-4 animate-spin";

/** Tracked field label used by the CabShare forms and task editor. */
export const FIELD_LABEL = "block text-xs font-bold uppercase tracking-wider text-text-muted";

/** Hand-rolled section heading that matches the `SectionHeader` title role. */
export const SECTION_TITLE = "text-balance text-sm font-black text-zinc-900 dark:text-white font-outfit tracking-tight";
