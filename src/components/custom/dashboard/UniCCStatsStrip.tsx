"use client";

import type { ReactNode } from "react";

export interface UniCCStatsStripCard {
  id: string;
  label: ReactNode;
  value: ReactNode;
  onSelect?: () => void;
  ariaLabel?: string;
}

export interface UniCCStatsStripProps {
  cards: UniCCStatsStripCard[];
}

const CARD_BASE_CLASS =
  "flex min-h-32 shrink-0 snap-start flex-col items-center justify-center rounded-2xl border border-border-muted bg-surface p-5 text-center shadow-sm transition-[background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none";
const CARD_FOCUS_CLASS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** A horizontally scrollable row of compact dashboard statistics. */
export default function UniCCStatsStrip({ cards }: UniCCStatsStripProps) {
  return (
    <div
      aria-label="Dashboard statistics"
      className="overflow-x-auto snap-x snap-mandatory px-4"
      data-scrollable
      role="region"
      tabIndex={0}
    >
      <div className="flex gap-4 px-2 py-4">
        {cards.map((card) => {
          const content = (
            <>
              <h3 className="text-sm font-semibold text-text-secondary">{card.label}</h3>
              <p className="mt-2 text-3xl font-bold text-text-heading">{card.value}</p>
            </>
          );
          const className = `${CARD_BASE_CLASS} w-[calc(50%-8px)] md:w-[calc(25%-12px)]`;

          return card.onSelect ? (
            <button
              key={card.id}
              aria-label={card.ariaLabel}
              className={`${className} ${CARD_FOCUS_CLASS} cursor-pointer hover:border-border-strong hover:bg-surface-secondary`}
              onClick={card.onSelect}
              type="button"
            >
              {content}
            </button>
          ) : (
            <article key={card.id} aria-label={card.ariaLabel} className={className}>
              {content}
            </article>
          );
        })}
      </div>
    </div>
  );
}
