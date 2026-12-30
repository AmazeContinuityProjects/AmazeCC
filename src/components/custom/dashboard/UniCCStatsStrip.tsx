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
  "unicc-stat-card cursor-pointer p-6 rounded-2xl shadow hover:shadow-lg transition flex-shrink-0 snap-start w-[calc(50%-8px)] md:w-[calc(25%-12px)] flex flex-col items-center justify-center text-center";
const CARD_FOCUS_CLASS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** A horizontally scrollable row of compact dashboard statistics. */
export default function UniCCStatsStrip({ cards }: UniCCStatsStripProps) {
  return (
    <div
      aria-label="Dashboard statistics"
      className="mx-4 overflow-x-auto snap-x snap-mandatory"
      data-scrollable
      role="region"
      tabIndex={0}
    >
      <div className="flex gap-4 px-2 py-4">
        {cards.map((card) => {
          const content = (
            <>
              <h3 className="unicc-stat-label text-lg font-semibold">{card.label}</h3>
              <p className="unicc-stat-value mt-2 text-3xl font-bold">{card.value}</p>
            </>
          );
          const className = `${CARD_BASE_CLASS} w-[calc(50%-8px)] md:w-[calc(25%-12px)]`;

          return card.onSelect ? (
            <button
              key={card.id}
              aria-label={card.ariaLabel}
              className={`${className} ${CARD_FOCUS_CLASS} cursor-pointer`}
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
