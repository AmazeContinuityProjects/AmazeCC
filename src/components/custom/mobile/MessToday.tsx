"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Utensils } from "lucide-react";
import { loadMessMenu, mealItems, mealNow, messMenuFile, type MessRow } from "@/lib/messMenu";
import { useNowMinute } from "@/lib/useNow";

/**
 * One line on Home for hostellers: the next meal and its first items
 * (critique #13; user: only for hostellers). Reads the menu the Mess page
 * already caches on this device, falling back to the bundled copy; never
 * blocks Home and renders nothing if no menu is available.
 */
export default function MessToday({ hostelInfo, onOpen }: { hostelInfo: any; onOpen: () => void }) {
  // Home re-renders often, so this wakes once a minute and only here.
  const minute = useNowMinute();
  const [menu, setMenu] = useState<MessRow[]>([]);
  const menuFile = messMenuFile(hostelInfo);

  useEffect(() => {
    let alive = true;
    void loadMessMenu(menuFile).then((rows) => alive && setMenu(rows));
    return () => {
      alive = false;
    };
  }, [menuFile]);

  const meal = mealNow(new Date(minute * 60_000));
  const items = mealItems(menu, meal.day, meal.name);
  if (!items) return null;
  // Late at night the line says the breakfast is tomorrow's (critique: it was ambiguous).
  const label = meal.tomorrow
    ? `Tomorrow's ${meal.name.toLowerCase()}`
    : meal.serving
      ? `${meal.name}, now`
      : meal.name;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-12 w-full items-center gap-3 rounded-[12px] border-2 border-border-ink bg-surface px-3 py-2 text-left shadow-brutal-sm brutal-press cursor-pointer"
    >
      <span className="icon-tone icon-tone-apricot flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border-2">
        <Utensils className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-label text-xs font-bold text-text-muted">Mess · {label}</span>
        <span className="block text-sm font-semibold leading-snug text-text-heading">{items}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
    </button>
  );
}
