"use client";

import { useState, type ReactNode } from "react";
import { TONE_BADGE, EMPTY_STATE } from "@/lib/uiTokens";

/**
 * Status pill, e.g. "today", "3 left", "recovered".
 *
 * Pass `as` to render a dot instead of a pill (used for the series marker in
 * section headers) so the tone map stays the single source of colour.
 */
export function ToneBadge({
  tone = "zinc",
  children,
  size = "md",
  icon,
  className = "",
}: {
  tone?: string;
  children: ReactNode;
  /**
   * `sm` is the list-row pill, `md` the default, `lg` the summary-tile
   * treatment. The three existed as hand-written `px-`/`text-` pairs in about a
   * dozen places; `lg` was added when the attendance summary banner needed a
   * chip big enough to be a headline stat rather than a row status.
   */
  size?: "sm" | "md" | "lg";
  /** Leading icon. Rendered at the text's own size so the pill stays one optical block. */
  icon?: ReactNode;
  className?: string;
}) {
  const sizing =
    size === "sm" ? "text-xs px-1.5 py-0.5" : size === "lg" ? "text-[13px] px-3 py-2" : "text-xs px-2 py-0.5";
  return (
    <span
      className={`${sizing} inline-flex items-center gap-1.5 font-mono font-semibold uppercase tracking-[0.06em] rounded-[6px] border-2 shrink-0 ${
        TONE_BADGE[tone] ?? TONE_BADGE.zinc
      } ${className}`.trim()}
    >
      {icon}
      {children}
    </span>
  );
}

/** Small filled dot in a tone colour — the list-row and section status marker. */
export function ToneDot({
  tone = "zinc",
  size = "sm",
  className = "",
}: {
  tone?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const dots: Record<string, string> = {
    // Darker than mint: a mint dot vanished on the green holiday tint.
    emerald: "bg-success-foreground",
    amber: "bg-ochre",
    sky: "bg-sage",
    // Assignment (violet) and Milestone (indigo) were the same filled teal
    // dot, so the calendar legend could not tell them apart (critique #20).
    // Same brand colour, different shape: a ring for violet.
    // Not border-primary: primary is ochre in dark mode, the class colour.
    violet: "bg-transparent border-[1.5px] border-text-primary",
    indigo: "bg-text-primary",
    absent: "bg-danger-foreground",
    red: "bg-coral",
    orange: "bg-orange",
    cyan: "bg-teal",
    zinc: "bg-text-secondary",
  };
  const box = size === "sm" ? "w-1.5 h-1.5" : "w-2 h-2";
  return <span className={`${box} rounded-full shrink-0 ${dots[tone] ?? dots.zinc} ${className}`.trim()} />;
}

/**
 * Tone dot + label, in one pill.
 *
 * This is `ToneBadge` with a leading dot, and it exists because the same
 * `inline-flex gap-1.5 rounded-full border uppercase` string with six different
 * hand-written tone class lists was pasted into every event row of the old
 * calendar. The tone map is already the single source of colour
 * (`TONE_BADGE`); this just adds the dot and the dot's colour so a caller
 * supplies text and a tone name, nothing else.
 */
export function DotPill({
  tone = "zinc",
  children,
  size = "sm",
  className = "",
}: {
  tone?: string;
  children: ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  const sizing = size === "sm" ? "text-xs px-1.5 py-0.5" : "text-[13px] px-2 py-0.5";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border-2 font-mono font-semibold uppercase tracking-[0.06em] whitespace-nowrap ${
        TONE_BADGE[tone] ?? TONE_BADGE.zinc
      } ${sizing} ${className}`.trim()}
    >
      <ToneDot tone={tone} size="sm" />
      {children}
    </span>
  );
}

/**
 * Tone key: a row of dots with labels, for reading a colour-coded surface.
 *
 * Takes the pairs and nothing else — the caller does not restate `ToneDot`'s
 * box, colour or sizing for each entry.
 */
export function ToneLegend({
  items,
  className = "",
}: {
  items: readonly { tone: string; label: ReactNode }[];
  className?: string;
}) {
  if (!items.length) return null;
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-label text-xs font-semibold text-text-muted ${className}`.trim()}
    >
      {items.map((item) => (
        <span key={item.label as string} className="inline-flex items-center gap-1.5">
          <ToneDot tone={item.tone} size="md" />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/**
 * A user's photo, at list-row size.
 *
 * Only for "this is *my* event" rows — a registration the user made for
 * themselves, where the picture answers "is this mine?" faster than any label.
 * It is not a user avatar in general: anything showing someone else's face
 * would be a different decision, with a different privacy default.
 *
 * Renders nothing without `src`, rather than a placeholder. The caller gates the
 * URL on the user's own photo-visibility setting, so an absent `src` is the
 * normal case for a user who turned that off, and a grey silhouette in every
 * EventHub row would read as a broken image rather than a choice.
 */
export function AvatarDot({
  src,
  name,
  className = "",
}: {
  src?: string;
  /** Used for the alt text, and to derive initials if the image fails. */
  name?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  const initials = String(name ?? "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    // `next/image` cannot be used here: the photo comes from whatever host
    // VTOP served it from, which is not in `remotePatterns`, and the site is a
    // static export with unoptimized images. Same reasoning as `BookCover`.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading="lazy"
      src={src}
      alt={name ? `${name}'s registered event` : "Your registered event"}
      onError={() => setFailed(true)}
      decoding="async"
      className={`h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10 ${className}`.trim()}
      data-initials={initials}
    />
  );
}

/**
 * Empty state.
 *
 * Two flavours: a bordered card with a tinted icon tile (the app's house
 * style) and the lighter dashed variant. Both take a `title` plus optional
 * body copy and an action, so callers never hand-roll the container.
 *
 * `icon` is a pre-sized node, e.g. `<CalendarX className="w-7 h-7" />`. Inside
 * the card it inherits the tile's tone colour (lucide icons stroke with
 * `currentColor`); the dashed variant has no tile, so the caller supplies the
 * colour there.
 */
export function EmptyPanel({
  icon,
  tone = "indigo",
  title,
  description,
  action,
  variant = "card",
  className = "",
}: {
  icon?: ReactNode;
  tone?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** `card` = tinted icon tile, `dashed` = lighter outlined box. */
  variant?: "card" | "dashed";
  className?: string;
}) {
  if (variant === "dashed") {
    return (
      <div className={`${EMPTY_STATE} ${className}`.trim()}>
        {icon}
        <p className="font-title text-lg font-extrabold text-text-heading mt-2">{title}</p>
        {description ? <p className="text-sm text-text-muted mt-1">{description}</p> : null}
        {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
      </div>
    );
  }

  const iconTones: Record<string, string> = {
    emerald: "bg-success-surface text-success-foreground",
    amber: "bg-highlight text-highlight-foreground",
    red: "bg-danger-surface text-danger-foreground",
    indigo: "bg-secondary text-secondary-foreground",
    violet: "bg-secondary text-secondary-foreground",
    sky: "bg-secondary text-secondary-foreground",
    zinc: "bg-surface-secondary text-text-primary",
  };

  return (
    <div
      className={`p-8 sm:p-10 rounded-[14px] card-surface border-2 border-border-ink text-center space-y-4 shadow-brutal-md ${className}`.trim()}
    >
      {icon ? (
        <div
          className={`w-14 h-14 rounded-[10px] border-2 border-border-ink flex items-center justify-center mx-auto ${
            iconTones[tone] ?? iconTones.indigo
          }`}
        >
          {icon}
        </div>
      ) : null}
      <div>
        <h3 className="font-display text-lg font-bold text-text-heading">{title}</h3>
        {description ? <p className="text-sm text-text-muted mt-1 max-w-sm mx-auto">{description}</p> : null}
      </div>
      {action ? <div className="flex justify-center">{action}</div> : null}
    </div>
  );
}
