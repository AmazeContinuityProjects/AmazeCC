"use client";

import { SegmentedControl } from "../shared/primitives";
import { SettingBox } from "../header/settings/SettingBox";
import { getCurrentWeekOfMonth, getSmartMenuText, mealNow } from "@/lib/messMenu";
import { useNowMinute } from "@/lib/useNow";
import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import { settingsAtom } from "@/store/settingsAtoms";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import { RefreshCcw, Utensils, Sun, Coffee, Moon } from "lucide-react";
import { useIsMobile } from "../shared";
import { WORKER_BASE } from "@/lib/workerBase";

/**
 * Mess menus, served by the AmazeCC worker rather than fetched from unmessify's
 * GitHub Pages in the browser.
 *
 * The worker caches each file for six hours, so one upstream fetch covers the
 * whole campus instead of one per student per visit. The filename is also on an
 * allowlist in the worker, which is why this is a plain map of known files and
 * not something built from user input.
 */
const messLinks: Record<string, Record<string, string>> = {
  Male: {
    "Non Veg": `${WORKER_BASE}/unmessify/VITC-M-N.json`,
    Veg: `${WORKER_BASE}/unmessify/VITC-M-V.json`,
    Special: `${WORKER_BASE}/unmessify/VITC-M-S.json`,
  },
  Female: {
    "Non Veg": `${WORKER_BASE}/unmessify/VITC-W-N.json`,
    Veg: `${WORKER_BASE}/unmessify/VITC-W-V.json`,
    Special: `${WORKER_BASE}/unmessify/VITC-W-S.json`,
  },
};

const fullToShortDay: Record<string, string> = {
  Monday: "MON",
  Tuesday: "TUE",
  Wednesday: "WED",
  Thursday: "THU",
  Friday: "FRI",
  Saturday: "SAT",
  Sunday: "SUN",
};

const shortToFullDay: Record<string, string> = Object.fromEntries(
  Object.entries(fullToShortDay).map(([full, short]) => [short, full]),
);

// Helper to determine current week of month (Week 1: 1-7, Week 2: 8-14, Week 3: 15-21, Week 4: 22+)
export default function MessDisplay({ hostelData, handleHostelDetailsFetch }: any) {
  if (!hostelData?.hostelInfo?.isHosteller) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center text-text-muted card-surface border-2 border-border-ink rounded-[14px] space-y-4 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center">
          <Utensils size={28} />
        </div>
        <div>
          <h3 className="text-base font-bold text-text-heading font-outfit">Hostel Mess Information</h3>
          <p className="text-xs text-text-muted mt-1 font-medium max-w-sm">
            You are currently not registered as a Hosteller in VTOP records.
          </p>
        </div>
        <button
          onClick={handleHostelDetailsFetch}
          className="px-4 py-2 rounded-xl bg-primary hover:brightness-110 text-primary-foreground text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
        >
          <RefreshCcw className="w-4 h-4" /> Reload Hostel Data
        </button>
      </div>
    );
  }

  const normalizeGender = (g: string) => (g?.toLowerCase() === "female" ? "Female" : "Male");

  // VTOP writes it as "NON", "NON VEG" or "Non-Veg", so only the start counts.
  const normalizeType = (t: string) => {
    const k = String(t || "").toUpperCase();
    return k.startsWith("NON") ? "Non Veg" : k.startsWith("SPECIAL") ? "Special" : "Veg";
  };

  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const currentMonth = new Date().toLocaleString("default", { month: "long" });
  const currentWeekNum = getCurrentWeekOfMonth();

  const [gender, setGender] = useState(normalizeGender(hostelData.hostelInfo?.gender) || "Male");
  const [type, setType] = useState(normalizeType(hostelData.hostelInfo?.messInfo) || "Veg");
  const settings = useAtomValue(settingsAtom);
  const smartMode = settings?.smartMessFilter ?? false;
  // Opens on the student's own mess; the pickers show only after "Change".
  const [picking, setPicking] = useState(!hostelData.hostelInfo?.messInfo);
  const [menu, setMenu] = useState<any[]>([]);
  const [activeDay, setActiveDay] = useState(today);
  const isMobile = useIsMobile();

  const shortDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

  async function fetchMenuWithCache(g: string, t: string) {
    const fileName = `VITC-${g[0].toUpperCase()}-${t[0].toUpperCase()}.json`;
    const localUrl = `/data/mess/${fileName}`;
    const remoteUrl = messLinks[g]?.[t] || messLinks.Male.Veg;

    try {
      const cached = getTypedStorageItem(fileName) as { list?: any[] } | null;
      if (cached?.list) {
        setMenu(cached.list);
      }
    } catch (err) {
      console.warn("Storage read failed:", err);
    }

    if (!getTypedStorageItem(fileName)) {
      try {
        const res = await fetch(localUrl);
        const data = await res.json();
        setMenu(data.list || []);
        setTypedStorageItem(fileName, data);
      } catch (err) {
        console.error("Error loading local mess JSON:", err);
      }
    }

    fetch(remoteUrl, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data?.list) {
          setMenu(data.list);
          setTypedStorageItem(fileName, data);
        }
      })
      .catch((err) => {
        console.warn("Remote fetch failed, using cached menu:", err);
      });
  }

  useEffect(() => {
    fetchMenuWithCache(gender, type);
  }, [gender, type]);

  const todayMenu = menu.find((day) => day.Day === activeDay);

  const minuteNow = useNowMinute();
  const currentMeal = mealNow(new Date(minuteNow * 60_000));
  const currentActiveMealName = currentMeal.serving ? currentMeal.name : null;

  const mealsList = [
    {
      name: "Breakfast",
      Icon: Sun,
      time: "7:30 AM - 9:00 AM",
      key: "Breakfast",
      accentColor: "text-warning-foreground",
    },
    {
      name: "Lunch",
      Icon: Utensils,
      time: "12:30 PM - 2:00 PM",
      key: "Lunch",
      accentColor: "text-primary",
    },
    {
      name: "Snacks",
      Icon: Coffee,
      time: "4:30 PM - 5:30 PM",
      key: "Snacks",
      accentColor: "text-success-foreground",
    },
    {
      name: "Dinner",
      Icon: Moon,
      time: "7:30 PM - 9:00 PM",
      key: "Dinner",
      accentColor: "text-primary",
    },
  ];

  const renderMenuContent = (rawText: string) => {
    if (!rawText || rawText.trim() === "" || rawText === "No items listed.") {
      return <p className="text-xs text-text-muted font-medium py-3 text-center">No items listed.</p>;
    }

    // Clean leading line numbers like "1. ", "2) ", etc. from every line
    const cleanedLines = rawText
      .split("\n")
      .map((line) => line.trim().replace(/^(\d+)[\.\)]\s*/, ""))
      .filter(Boolean);

    return (
      <ul className="space-y-2">
        {cleanedLines.map((line, idx) => (
          <li key={idx} className="flex items-start gap-2 text-base text-text-primary leading-snug">
            <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-primary mt-2" />
            <span className="flex-1">{line}</span>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-6 relative">
      <div className="space-y-4">
        <div>
          <h1 className="font-title text-[28px] sm:text-[36px] font-extrabold text-text-heading leading-[1.05]">
            Mess menu
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {smartMode ? `Week ${currentWeekNum} of ${currentMonth}` : `${currentMonth}, all weeks`}
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-text-secondary">
            {gender === "Female" ? "Women's" : "Men's"} · {type === "Non Veg" ? "Non-veg" : type}
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              aria-expanded={picking}
              className="hit-expand relative cursor-pointer text-primary underline underline-offset-4"
            >
              {picking ? "Done" : "Change"}
            </button>
          </p>
        </div>
        {picking ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <SegmentedControl
              grow
              value={gender}
              onChange={setGender}
              options={[
                { value: "Male", label: "Men's" },
                { value: "Female", label: "Women's" },
              ]}
            />
            <SegmentedControl
              grow
              value={type}
              onChange={setType}
              options={[
                { value: "Veg", label: "Veg" },
                { value: "Non Veg", label: "Non-veg" },
                { value: "Special", label: "Special" },
              ]}
            />
          </div>
        ) : null}
      </div>

      {/* Days Selector Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none w-full justify-start sm:justify-center">
        {shortDays.map((short) => {
          const fullDayName = shortToFullDay[short];
          const isSelected = fullDayName === activeDay;
          const isActualToday = fullDayName === today;
          return (
            <button
              key={short}
              onClick={() => setActiveDay(fullDayName)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-surface text-text-primary border-2 border-border-ink hover:bg-surface-hover"
              }`}
            >
              {isActualToday && (
                <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-surface" : "bg-mint"}`} />
              )}
              <span>{short}</span>
            </button>
          );
        })}
      </div>

      {/* Meals Cards Display */}
      {todayMenu ? (
        <div className="space-y-4">
          {isMobile ? (
            <div className="space-y-5">
              {mealsList.map((meal) => {
                const rawText = todayMenu[meal.key] || "";
                const now = activeDay === today && currentActiveMealName === meal.name;
                return (
                  <SettingBox
                    key={meal.name}
                    name={now ? `${meal.name}, being served now` : meal.name}
                    icon={meal.Icon}
                    tone={now ? "amber" : "sky"}
                    note={meal.time}
                  >
                    <div className="px-4 py-3.5">
                      {renderMenuContent(smartMode ? getSmartMenuText(rawText, currentWeekNum) : rawText)}
                    </div>
                  </SettingBox>
                );
              })}
            </div>
          ) : (
            /* Desktop 4-Grid Card View */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {mealsList.map((meal) => {
                const rawText = todayMenu[meal.key] || "";
                const displayText = smartMode ? getSmartMenuText(rawText, currentWeekNum) : rawText;
                const isCurrentNow = activeDay === today && currentActiveMealName === meal.name;
                const MealIcon = meal.Icon;

                return (
                  <div
                    key={meal.name}
                    className={`rounded-[14px] border-2 border-border-ink p-4.5 transition-all flex flex-col justify-between text-left ${
                      // The meal being served now is the loud card (sage).
                      isCurrentNow ? "bg-secondary shadow-brutal-md" : "card-surface shadow-brutal-sm"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-ink pb-2.5">
                        <div className="flex items-center gap-2.5">
                          <MealIcon size={18} className="shrink-0 text-text-heading" aria-hidden />
                          <div>
                            <h3 className="font-display text-base font-bold text-text-heading">{meal.name}</h3>
                            <p className="mt-0.5 whitespace-nowrap font-mono text-xs text-text-muted">{meal.time}</p>
                          </div>
                        </div>
                        {isCurrentNow && (
                          <span className="shrink-0 rounded-[6px] border-2 border-obsidian bg-ochre px-1.5 py-0.5 font-mono text-xs font-bold uppercase text-obsidian">
                            Serving now
                          </span>
                        )}
                      </div>

                      <div className="pt-1 min-h-[140px]">{renderMenuContent(displayText)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="p-8 text-center card-surface border-2 border-border-ink rounded-2xl">
          <p className="text-base text-text-primary">No menu for {activeDay}.</p>
        </div>
      )}
    </div>
  );
}
