"use client";

import { valueFitClass } from "@/lib/valueFit";
import { useRef, type ReactNode } from "react";
import { cn } from "@amazecontinuityprojects/amazeui";
import { TILE, TONE_BADGE, TONE_TEXT } from "@/lib/uiTokens";
import type { CarouselState } from "./useCarousel";
import { useHorizontalSwipe } from "./useHorizontalSwipe";
import type { PrivacyCategory } from "@/lib/privacyMode";

/**
 * The rotating "insight" tile.
 *
 * Eight pages had this tile: hero stat, an auto-advancing carousel of them. The
 * three-slot body (label + badge / big value / subline + dots) and dot indicator
 * were character-identical in all eight — what differed was the headline size,
 * whether the tile was clickable, and whether the dots were buttons.
 *
 * ## Swiping
 *
 * Every instance is swipeable, because a card that moves on its own but cannot
 * be moved by hand is a card you have to wait out. Drag left or right, on a
 * touch screen or a mouse, and it advances; the dots and the arrow keys do the
 * same thing for anyone not dragging. The gesture itself lives in
 * `useHorizontalSwipe` — the home page's week strip is the second surface that
 * needed it — so this file is down to the tile's own markup.
 *
 * The one thing that is still tile-specific is the pause: a drag must not be
 * undone by the autoplay tick that happens to land under the finger, and the
 * tile is the one surface here with autoplay. Hence `onActiveChange`.
 */

const LABEL = "font-label text-xs font-semibold text-text-muted min-w-0 break-words";
const BADGE =
  "font-mono text-xs font-semibold uppercase tracking-[0.06em] px-1 py-0 sm:px-1.5 sm:py-0.5 rounded-[6px] border-2 shrink-0";
const SUBLINE = "font-mono text-xs text-text-muted min-w-0";
const DOT_ACTIVE = "w-4 bg-text-primary";
const DOT_IDLE = "w-1.5 bg-border-muted";

export interface InsightSlide {
  id: string;
  /** Small kicker, e.g. "CGPA" or "Next Exam". */
  label: ReactNode;
  /** The big number or code. */
  value: ReactNode;
  sub?: ReactNode;
  /** Top-right pill. Omit for none. */
  badge?: ReactNode;
  /** Colours the value and the badge. `neutral` = heading ink. */
  tone?: string;
  onClick?: () => void;
  /** Overrides the tone-derived value colour (for pages with bespoke colours). */
  valueClassName?: string;
  /** Overrides the tone-derived badge colour. */
  badgeClassName?: string;
  /** Hide class applied in place, e.g. `crayon-hide` for the CGPA privacy toggle. */
  blur?: string;
  /** Makes the headline eligible for a category privacy switch. */
  privacyCategory?: PrivacyCategory;
  /** Optional categories for supporting text and derived status. */
  subPrivacyCategory?: PrivacyCategory;
  badgePrivacyCategory?: PrivacyCategory;
  /**
   * Accessible name for this slide's dot. Needed when the visible `label` is
   * identical across slides (e.g. two attendance tiles both labelled
   * "Attendance"), otherwise the dots announce the same thing twice.
   */
  dotLabel?: string;
}

export function InsightCarousel({
  slides,
  carousel,
  headlineSize = "sm",
  // 144px on phones too (owner: tiles felt cramped once the status badge
  // wraps under the label at phone width).
  height = "h-36",
  interactiveDots = false,
  compactDots = false,
  fixedFooter = false,
  footerRight,
  pauseOnHover = true,
  ariaLabel,
  className = "",
  wrapSub = false,
}: {
  slides: readonly InsightSlide[];
  carousel: CarouselState;
  headlineSize?: "sm" | "lg";
  /** Pinned height by default; some pages use a min-height. */
  height?: string;
  interactiveDots?: boolean;
  /** Use small circular indicators and reserve a stable supporting-text area. */
  compactDots?: boolean;
  fixedFooter?: boolean;
  /** Trailing content on the footer line, next to the dots. */
  footerRight?: ReactNode;
  pauseOnHover?: boolean;
  ariaLabel?: string;
  className?: string;
  /** Let supporting text use the available card height. */
  wrapSub?: boolean;
}) {
  // Tracked separately from `paused` so that letting go of a touch while the
  // pointer is still over the tile does not resume autoplay underneath a
  // mouse cursor that is deliberately hovering.
  const hovering = useRef(false);

  // Before the empty guard: a hook that is called conditionally loses its ref
  // and silently stops working the first time the slide list empties.
  const swipeable = slides.length > 1;
  const swipe = useHorizontalSwipe({
    enabled: swipeable,
    onNext: carousel.next,
    onPrev: carousel.prev,
    onActiveChange: (active) => {
      if (active) carousel.setPaused(true);
      else carousel.setPaused(pauseOnHover && hovering.current);
    },
  });

  if (slides.length === 0) return null;

  const slide = slides[carousel.index] ?? slides[0];
  const clickable = slides.some((s) => s.onClick);
  const slideClickable = !!slide.onClick;

  const tone = slide.tone;
  const valueTone = !tone || tone === "neutral" || tone === "default" ? "text-hero" : (TONE_TEXT[tone] ?? "text-hero");

  // The tile is a div, not a button: `interactiveDots` needs real sibling
  // buttons and a button-inside-button is invalid HTML (and swallows the dot
  // click). The whole tile stays clickable via one absolutely positioned
  // overlay button, with the decorative body made click-transparent on top.
  const dots =
    slides.length > 1 ? (
      <span className="flex items-center gap-1" aria-hidden={!interactiveDots}>
        {slides.map((s, i) =>
          interactiveDots ? (
            <button
              key={s.id}
              type="button"
              onClick={() => carousel.go(i)}
              aria-label={`Show ${s.dotLabel ?? (typeof s.label === "string" ? s.label : `slide ${i + 1}`)}`}
              className={cn(
                "h-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-strong dark:focus-visible:ring-text-secondary",
                compactDots
                  ? i === carousel.index
                    ? "w-1.5 bg-secondary"
                    : "w-1.5 bg-border-muted"
                  : i === carousel.index
                    ? DOT_ACTIVE
                    : DOT_IDLE,
              )}
            />
          ) : (
            <span
              key={s.id}
              className={cn(
                "h-1.5 rounded-full",
                compactDots
                  ? i === carousel.index
                    ? "w-1.5 bg-secondary"
                    : "w-1.5 bg-border-muted"
                  : i === carousel.index
                    ? DOT_ACTIVE
                    : DOT_IDLE,
              )}
            />
          ),
        )}
      </span>
    ) : null;

  return (
    <div
      role={ariaLabel ? "region" : undefined}
      aria-label={ariaLabel}
      className={cn(
        TILE,
        height,
        // Brand press (DESIGN_LANGUAGE §5 bans scale pops).
        slideClickable && "brutal-press cursor-pointer",
        !slideClickable && "cursor-default",
        // Ours to pan horizontally; the page keeps its own vertical scroll.
        swipe.className,
        className,
      )}
      onMouseEnter={() => {
        if (!pauseOnHover || !swipeable) return;
        hovering.current = true;
        carousel.setPaused(true);
      }}
      onMouseLeave={() => {
        hovering.current = false;
        carousel.setPaused(false);
      }}
      {...swipe.handlers}
    >
      {clickable ? (
        <button
          type="button"
          onClick={slide.onClick}
          disabled={!slideClickable}
          // Always named: the card's own text sits above this button with
          // pointer-events off, so a screen reader would otherwise hear "button".
          aria-label={ariaLabel ?? slideText(slide)}
          tabIndex={slideClickable ? 0 : -1}
          className="absolute inset-0 z-0 rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-strong dark:focus-visible:ring-text-secondary focus-visible:ring-inset"
        />
      ) : null}

      <div
        className={cn(
          "flex items-center justify-between gap-x-1 gap-y-1.5 relative z-10 pointer-events-none",
          fixedFooter ? "flex-nowrap" : "flex-wrap",
        )}
      >
        <span className={LABEL}>{slide.label}</span>
        {slide.badge ? (
          <span
            data-private={slide.badgePrivacyCategory}
            className={cn(BADGE, slide.badgeClassName ?? TONE_BADGE[tone] ?? TONE_BADGE.zinc)}
          >
            {slide.badge}
          </span>
        ) : null}
      </div>

      {/* fixedFooter: the dots sit beside the value, so the caption below
          keeps the full width (team review: "Lowest 58% · Web…" was cut). */}
      <div className="flex min-h-0 flex-1 items-center justify-between gap-2 min-w-0 relative z-10 pointer-events-none">
        <p
          data-private={slide.privacyCategory ?? "all"}
          className={cn(
            "font-display font-bold tracking-tight block",
            valueFitClass(slide.value, headlineSize),
            valueTone,
            slide.valueClassName,
            slide.blur,
          )}
        >
          {slide.value}
        </p>
        {fixedFooter && dots ? <span className="pointer-events-auto shrink-0 self-end pb-2">{dots}</span> : null}
      </div>

      <div
        className={cn(
          "relative z-10",
          // Caption and dots share the bottom row, so a short caption leaves
          // no empty band under it (team review: uneven padding).
          fixedFooter
            ? "flex items-end justify-between gap-2"
            : cn("flex justify-between gap-2", wrapSub ? "items-end flex-wrap" : "items-center"),
        )}
      >
        {slide.sub ? (
          <p
            data-private={slide.subPrivacyCategory}
            className={cn(
              SUBLINE,
              "pointer-events-none",
              fixedFooter
                ? "min-w-0 flex-1 line-clamp-2 overflow-hidden leading-snug break-words"
                : wrapSub
                  ? "leading-snug break-words"
                  : "truncate",
            )}
          >
            {slide.sub}
          </p>
        ) : fixedFooter ? (
          <span className="flex-1" />
        ) : (
          <span />
        )}
        {!fixedFooter || footerRight ? (
          <div className="flex items-center gap-2 shrink-0">
            {footerRight}
            {fixedFooter ? null : dots}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Plain-text name for a slide (its fields may be nodes; numbers and strings only). */
function slideText(slide: InsightSlide): string {
  const t = (n: ReactNode) => (typeof n === "string" || typeof n === "number" ? String(n) : "");
  return [t(slide.label), t(slide.value), t(slide.sub)].filter(Boolean).join(", ") || "Open details";
}
