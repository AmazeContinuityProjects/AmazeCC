"use client";

import { valueFitClass } from "@/lib/valueFit";
import type { ElementType, ReactNode } from "react";
import { TILE, LIST_SHELL, SECTION_CHIP, TONE_BADGE, TONE_TEXT } from "@/lib/uiTokens";
import type { PrivacyCategory } from "@/lib/privacyMode";

/**
 * Section header: an indigo icon, a heavy title, an optional count chip and an
 * optional right-hand slot (deep link, filter, action). Copy-pasted in four
 * places before this existed.
 */
export function SectionHeader({
  icon: Icon,
  leading,
  title,
  count,
  right,
  className = "",
}: {
  icon?: ElementType;
  /** Custom marker before the title (e.g. a tone dot). Wins over `icon`. */
  leading?: ReactNode;
  title: ReactNode;
  count?: number;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-2 px-1 ${className}`.trim()}>
      <div className="flex items-center gap-2 min-w-0">
        {leading ?? (Icon ? <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden /> : null)}
        <h2 className="font-title text-[15px] font-bold text-text-heading truncate">{title}</h2>
        {typeof count === "number" ? <span className={`${SECTION_CHIP} shrink-0`}>{count}</span> : null}
      </div>
      {right ? <div className="flex items-center gap-2 shrink-0">{right}</div> : null}
    </div>
  );
}

/**
 * Hero stat tile.
 *
 * `height` is pinned rather than a min-height on purpose: with three stacked
 * lines a min-height lets the content grow into the tile's own padding and
 * collide. The default matches the other pages' 32/36 rhythm.
 *
 * Constant by design — a tile is a measurement that does not change under the
 * reader. A set of values worth rotating through is an `InsightCarousel`, and
 * something that navigates belongs in a section header as an action, not here.
 * The calendar page tried all three in one row and none of them read.
 */
/** A value that is a name, not a measurement ("Complex Variables…", "All done"):
 *  set in the title face, which is narrower than mono and reads as words. */
function isWordValue(value: ReactNode): boolean {
  return typeof value === "string" && /^[A-Za-z]/.test(value.trim());
}

export function StatTile({
  label,
  value,
  sub,
  badge,
  icon,
  tone = "emerald",
  variant = "default",
  // 144px on phones too (owner: tiles felt cramped once the status badge
  // wraps under the label at phone width).
  height: fixedHeight,
  className = "",
  privacyCategory,
  meter,
  meterStyle = "ring",
  meterNote,
  wrapSub = false,
  inlineSub = false,
}: {
  /** `bar`: the number large with a thin bar under it (Home; team review: shorter cards). */
  meterStyle?: "ring" | "bar";
  /** Attendance ring; the target is announced alongside the current value. */
  meter?: { value: number; target: number };
  /** One line under the bar-style meter. */
  meterNote?: ReactNode;
  /** Allow supporting text to wrap when the tile has room to grow. */
  wrapSub?: boolean;
  /** A short card: a smaller value with the supporting text beside it, on one baseline. */
  inlineSub?: boolean;
  /**
   * Brand stat-card variants: `default` = surface card; `highlight` = solid
   * ochre card with ink text (the one loud card in a row); `primary` = teal
   * card with paper text and an ochre number.
   */
  variant?: "default" | "highlight" | "primary";
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  /** Optional top-right pill, e.g. "2 today". */
  badge?: ReactNode;
  /**
   * Optional top-right icon, for a tile that identifies itself by glyph rather
   * than by a number. Mutually exclusive in practice with `badge` — a tile wants
   * one marker, and `badge` wins if both are passed because it is the stronger
   * signal.
   */
  icon?: ReactNode;
  /** Tints `value`, and the badge when one is given. `neutral` = heading ink. */
  tone?: string;
  height?: string;
  className?: string;
  /** Makes this number eligible for one of the category privacy switches. */
  privacyCategory?: PrivacyCategory;
}) {
  // "neutral"/"default" means "no tint" — plain heading ink rather than a
  // toned-down grey, so an uncoloured tile does not look disabled.
  const height = fixedHeight ?? (inlineSub ? "gap-1.5 !p-3" : "h-36");
  const loud = variant !== "default";
  const valueTone =
    variant === "highlight"
      ? "text-highlight-foreground"
      : variant === "primary"
        ? "text-highlight"
        : !tone || tone === "neutral" || tone === "default"
          ? "text-hero"
          : (TONE_TEXT[tone] ?? "text-hero");
  const surface =
    variant === "highlight"
      ? "stat-loud !bg-highlight dark:!bg-surface text-highlight-foreground"
      : variant === "primary"
        ? "!bg-teal text-cream dark:!bg-surface-tertiary dark:text-text-primary"
        : "";
  const labelTone = loud ? "opacity-80" : "text-text-muted";
  const subTone = loud ? "opacity-80" : "text-text-muted";

  return (
    <div className={`${TILE} ${surface} ${height} ${className}`.trim()}>
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5">
        <span className={`font-label text-xs font-semibold ${labelTone} min-w-0 break-words`}>{label}</span>
        {badge ? (
          <span
            // Shown on phones too, tighter (critique: hiding it left "79%"
            // with no Safe/Warning word); the row wraps if it cannot fit.
            className={`font-mono text-xs font-semibold uppercase tracking-[0.06em] px-1 py-0 sm:px-1.5 sm:py-0.5 rounded-[6px] border-2 shrink-0 ${
              loud ? "bg-text-primary text-background border-border-ink" : (TONE_BADGE[tone] ?? TONE_BADGE.zinc)
            }`}
          >
            {badge}
          </span>
        ) : icon ? (
          <span className="shrink-0">{icon}</span>
        ) : null}
      </div>

      {meter && meterStyle === "bar" ? (
        <div className="mt-auto min-w-0 space-y-1.5 pt-1">
          <div className="flex min-w-0 items-baseline justify-between gap-2">
            <span
              data-private={privacyCategory ?? "all"}
              className="font-display text-3xl font-bold leading-none tabular-nums text-highlight-foreground"
            >
              {value}
            </span>
            {sub ? (
              <span className={`min-w-0 truncate whitespace-nowrap font-mono text-xs ${subTone}`}>{sub}</span>
            ) : null}
          </div>
          <div
            role="meter"
            aria-label={`${Math.round(meter.value)}% of classes attended; the mark shows 75%`}
            aria-valuenow={Math.max(0, Math.min(100, Math.round(meter.value)))}
            aria-valuemin={0}
            aria-valuemax={100}
            data-private={privacyCategory ?? "all"}
            className="relative h-2 w-full rounded-full border-[1.5px] border-obsidian bg-text-primary/15"
          >
            <span
              className={`absolute inset-y-0 left-0 rounded-full ${meter.value < 75 ? "bg-coral" : "bg-teal"}`}
              style={{ width: `${Math.max(0, Math.min(100, meter.value))}%` }}
              data-attendance-arc="true"
            />
            <span className="absolute -inset-y-1 left-[75%] w-0.5 bg-text-primary" data-target-tick="75" aria-hidden />
          </div>
          {meterNote ? (
            <p data-private={privacyCategory ?? "all"} className={`text-xs ${subTone}`}>
              {meterNote}
            </p>
          ) : null}
        </div>
      ) : meter ? (
        <div className="flex min-w-0 flex-1 items-center gap-1 py-1">
          <div
            role="meter"
            aria-label={`${Math.round(meter.value)}% of classes attended; ring marker indicates 75%`}
            aria-valuenow={Math.max(0, Math.min(100, Math.round(meter.value)))}
            aria-valuemin={0}
            aria-valuemax={100}
            data-private={privacyCategory ?? "all"}
            className="relative flex h-[68px] w-[68px] min-[380px]:h-[72px] min-[380px]:w-[72px] min-[420px]:h-20 min-[420px]:w-20 shrink-0 items-center justify-center text-teal"
          >
            <svg viewBox="0 0 72 72" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="36" cy="36" r="31" fill="none" stroke="currentColor" strokeWidth="5" opacity="0.2" />
              {meter.value > 0 && meter.value < 75 ? (
                <circle
                  cx="36"
                  cy="36"
                  r="31"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  pathLength="100"
                  className="text-obsidian"
                  strokeDasharray={`${Math.max(0, Math.min(100, meter.value))} 100`}
                  aria-hidden="true"
                />
              ) : null}
              <circle
                cx="36"
                cy="36"
                r="31"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeOpacity={meter.value <= 0 ? 0 : 1}
                pathLength="100"
                className={meter.value < 75 ? "text-coral" : "text-teal"}
                strokeDasharray={`${Math.max(0, Math.min(100, meter.value))} 100`}
                data-attendance-arc="true"
              />
              {/* SVG rotates -90 degrees, so this radial line marks 75% (the left edge). */}
              <line
                x1="36"
                y1="1.5"
                x2="36"
                y2="8.5"
                strokeWidth="4"
                strokeLinecap="round"
                className="stroke-obsidian"
              />
              <line
                x1="36"
                y1="1.5"
                x2="36"
                y2="8.5"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="stroke-cream"
                data-target-tick="75"
              />
            </svg>
            <span
              className={`font-display ${typeof value === "string" && value.length >= 5 ? "text-base" : "text-2xl"} font-bold tabular-nums text-highlight-foreground`}
            >
              {value}
            </span>
          </div>
          {sub ? <div className={`min-w-0 font-label text-xs leading-tight ${subTone}`}>{sub}</div> : null}
        </div>
      ) : inlineSub ? (
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
          <p
            data-private={privacyCategory ?? "all"}
            className={`font-display text-xl font-bold leading-tight tabular-nums ${valueTone}`}
          >
            {value}
          </p>
          {sub ? <p className={`ml-auto min-w-0 text-right text-xs ${subTone}`}>{sub}</p> : null}
        </div>
      ) : (
        <>
          <div className="my-auto min-w-0">
            <p
              data-private={privacyCategory ?? "all"}
              className={`${isWordValue(value) ? "font-title font-extrabold" : "font-display font-bold"} tracking-tight block truncate ${valueFitClass(value)} ${valueTone}`}
            >
              {value}
            </p>
          </div>
          {sub ? (
            <div
              className="flex items-center justify-between gap-2 min-w-0"
              title={typeof sub === "string" ? sub : undefined}
            >
              <div
                className={`font-mono text-xs ${subTone} min-w-0 ${wrapSub ? "whitespace-normal break-words" : "truncate"}`}
              >
                {sub}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Grouped list container — the workhorse for "N rows that look like one card". */
export function ListShell({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`${LIST_SHELL} ${className}`.trim()}>{children}</div>;
}

const ROW_TITLE = "font-bold text-sm text-text-heading truncate font-outfit leading-tight";
const ROW_SUBTITLE_BASE = "text-xs text-text-secondary dark:text-text-muted font-medium mt-0.5";
const ROW_SUBTITLE = `${ROW_SUBTITLE_BASE} truncate`;
const ROW_SUBTITLE_WRAP = `${ROW_SUBTITLE_BASE} whitespace-normal break-words`;

/**
 * The title + muted subtitle block that sits inside a list row.
 *
 * Twenty-odd rows across the app had this exact pair of class strings and an
 * identical `min-w-0 flex-1` wrapper, so it is written once here. `right` is a
 * slot rather than baked in because what trails a row title is the thing that
 * actually varies — a chip, a tone badge, a chevron, a price.
 */
export function ListRowText({
  title,
  subtitle,
  titleTag: Tag = "p",
  titleTooltip,
  wrapSubtitle = false,
  right,
  className = "",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Sites disagree between `<p>` and `<h3>`; pass the heading when there is one. */
  titleTag?: "p" | "h3" | "h4" | "span";
  /** Native tooltip, for titles that truncate to something unreadable. */
  titleTooltip?: string;
  /** Keep longer explanatory copy visible instead of truncating to one line. */
  wrapSubtitle?: boolean;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 flex-1 ${className}`.trim()}>
      <div className="flex items-center gap-2 min-w-0">
        <Tag className={ROW_TITLE} title={titleTooltip}>
          {title}
        </Tag>
        {right ? <div className="flex items-center gap-2 shrink-0">{right}</div> : null}
      </div>
      {subtitle ? <p className={wrapSubtitle ? ROW_SUBTITLE_WRAP : ROW_SUBTITLE}>{subtitle}</p> : null}
    </div>
  );
}

/**
 * A one-line proportion bar.
 *
 * "How much of the credit basket is earned", "how common is this grade", "this
 * term's GPA out of ten" — all the same object. It was a local in the curriculum
 * page until the grade history wanted a second one, and two local copies of a
 * six-line div is exactly the retyping `uiTokens` exists to stop.
 *
 * `tone` is a bare background class, not a tone name, because the caller is
 * choosing a hue against something the component cannot see (earned vs ongoing,
 * an `S` against a `C`).
 */
export function MiniBar({
  pct,
  tone,
  className = "",
}: {
  /** 0-100. Clamped, so a bad number renders an empty bar rather than an overflow. */
  pct: number;
  tone: string;
  className?: string;
}) {
  return (
    <div
      className={`w-full h-2.5 rounded-full border-2 border-border-ink bg-surface-secondary overflow-hidden ${className}`.trim()}
    >
      <div
        className={`h-full rounded-full transition-all ${tone}`}
        style={{ width: `${Math.max(0, Math.min(pct, 100))}%` }}
      />
    </div>
  );
}

/**
 * Small label-over-value cell for a 2-up facts grid.
 *
 * The label is uppercase micro-type and the value is bold ink, which is the
 * convention wherever a page shows "Label / Value" in a grid.
 */
export function KeyValue({
  label,
  value,
  valueClassName = "",
  className = "",
}: {
  label: ReactNode;
  value: ReactNode;
  /** Recolour the value (status text) or lay it out inline (icon + text). */
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={`p-3 rounded-[10px] bg-surface-secondary border-2 border-border-ink ${className}`.trim()}>
      <span className="font-label text-xs font-semibold text-text-muted block mb-0.5">{label}</span>
      <span className={`font-bold text-text-heading ${valueClassName}`.trim()}>{value}</span>
    </div>
  );
}
