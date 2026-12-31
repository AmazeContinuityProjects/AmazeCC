"use client";

import type { ReactNode } from "react";

export interface UniCCStatsStripCard {
  id: string;
  label: ReactNode;
  /** Big statistic. Ignored when `body` is provided. */
  value?: ReactNode;
  /**
   * Custom card body for stats that are not a single big number (e.g. the
   * Mid/End Sem feedback status). Rendered under the label; the caller owns
   * its typography so a long status sentence never inherits `text-3xl`.
   */
  body?: ReactNode;
  /**
   * Take a full snap page on phones. Dense bodies (two status columns) do not
   * fit the half-width card; on `md`+ every card returns to the quarter row.
   */
  wide?: boolean;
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
      data-privacy-zone
      data-scrollable
      role="region"
      tabIndex={0}
    >
      <div className="flex gap-4 px-2 py-4">
        {cards.map((card) => {
          const content = (
            <>
              <h3 className="unicc-stat-label text-lg font-semibold">{card.label}</h3>
              {card.body ?? <p className="unicc-stat-value mt-2 text-3xl font-bold">{card.value}</p>}
            </>
          );
          const widthClass = card.wide
            ? "w-[calc(100%-8px)] md:w-[calc(25%-12px)]"
            : "w-[calc(50%-8px)] md:w-[calc(25%-12px)]";
          const className = `${CARD_BASE_CLASS} ${widthClass}`;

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
