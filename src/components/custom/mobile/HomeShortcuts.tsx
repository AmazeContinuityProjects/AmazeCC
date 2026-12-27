"use client";

import { useEffect, useState, type ElementType } from "react";
import { ArrowDown, ArrowUp, Check, LayoutGrid, Pencil, Plus, RotateCcw, Search, X } from "lucide-react";
import BottomSheet from "../shared/BottomSheet";

export interface HomeShortcut {
  key: string;
  label: string;
  Icon: ElementType;
  onClick: () => void;
}

const STORE = "amazecc_home_shortcuts";

export const DEFAULT_SHORTCUTS = ["timetable", "grades", "biometric"];

/** The previous default, re-seeded once below; a customised list is kept. */
const LEGACY_DEFAULT = ["timetable", "exams", "predictor", "grades", "rooms", "od", "classmates"];
const MAX = 8;

/**
 * Shortcut key -> module id, so each tile wears its module's colour. One
 * condensed tone map (our palette) rather than a per-module design token.
 */
const SHORTCUT_MODULE: Record<string, string> = {
  timetable: "calendar",
  exams: "academics",
  predictor: "attendance",
  grades: "academics",
  marks: "academics",
  rooms: "tools",
  od: "attendance",
  classmates: "social",
  faculty: "academics",
  calendar: "calendar",
  biometric: "attendance",
  mess: "hostel",
  tasks: "tools",
};
const MODULE_TONE: Record<string, string> = {
  calendar: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  academics: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  attendance: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  tools: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  social: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  hostel: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
};
const tone = (key: string) =>
  MODULE_TONE[SHORTCUT_MODULE[key] ?? ""] ?? "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300";

/** Short names for the small tiles; the full name stays the accessible name. */
const SHORT_LABEL: Record<string, string> = {
  predictor: "Skip plan",
  grades: "Grades",
  biometric: "Biometric",
  rooms: "Free rooms",
};

const TILE_ICON = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg";

function readChosen(all: HomeShortcut[]): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || "null");
    if (Array.isArray(raw)) {
      const keys = raw.filter((k): k is string => typeof k === "string" && all.some((s) => s.key === k));
      // Still on the old default? Take the new one. Anything custom is kept.
      if (keys.length === LEGACY_DEFAULT.length && LEGACY_DEFAULT.every((k, i) => keys[i] === k)) {
        return DEFAULT_SHORTCUTS.filter((k) => all.some((s) => s.key === k));
      }
      return keys;
    }
  } catch {}
  return DEFAULT_SHORTCUTS.filter((k) => all.some((s) => s.key === k));
}

/**
 * The Home shortcut bar: three pins and More on phones, six pins on wide
 * screens, with an editor that persists the choice in `amazecc_home_shortcuts`.
 *
 * Replaces the block of big quick-action buttons that used to sit at the
 * bottom of the home page - same destinations, one compact, reorderable row.
 */
export default function HomeShortcuts({
  all,
  layout = "bar",
  enabled = true,
}: {
  all: HomeShortcut[];
  layout?: "bar" | "panel";
  enabled?: boolean;
}) {
  const [chosen, setChosen] = useState<string[]>(DEFAULT_SHORTCUTS);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const sync = () => setChosen(readChosen(all));
    sync();
    window.addEventListener("amazecc-shortcuts-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("amazecc-shortcuts-changed", sync);
      window.removeEventListener("storage", sync);
    };
    // `all` is rebuilt every render; the keys are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.map((s) => s.key).join(",")]);

  if (!enabled) return null;

  const save = (next: string[]) => {
    setChosen(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
      window.dispatchEvent(new Event("amazecc-shortcuts-changed"));
    } catch {}
  };
  const toggle = (key: string) =>
    save(chosen.includes(key) ? chosen.filter((k) => k !== key) : chosen.length >= MAX ? chosen : [...chosen, key]);
  const move = (key: string, by: -1 | 1) => {
    const i = chosen.indexOf(key);
    const j = i + by;
    if (i < 0 || j < 0 || j >= chosen.length) return;
    const next = [...chosen];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  const reset = () => save(DEFAULT_SHORTCUTS.filter((k) => all.some((s) => s.key === k)));

  const pinned = chosen
    .map((key) => all.find((item) => item.key === key))
    .filter((item): item is HomeShortcut => Boolean(item));
  const categories: Array<{ label: string; keys: string[] }> = [
    { label: "Academics", keys: ["timetable", "exams", "grades", "marks", "faculty"] },
    { label: "Attendance", keys: ["predictor", "od", "calendar", "biometric"] },
    { label: "Campus and tools", keys: ["rooms", "mess", "tasks", "classmates"] },
  ];
  const search = query.trim().toLowerCase();
  const matches = all.filter((item) => item.label.toLowerCase().includes(search));
  const categorized = new Set(categories.flatMap((category) => category.keys));
  const groups = [
    ...categories,
    { label: "More", keys: all.filter((item) => !categorized.has(item.key)).map((item) => item.key) },
  ];

  const editButton = (
    <button
      type="button"
      onClick={() => setEditing((e) => !e)}
      aria-pressed={editing}
      className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors active:scale-95 ${
        editing
          ? "bg-indigo-600 text-white shadow-sm"
          : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400"
      }`}
    >
      {editing ? <Check className="h-4 w-4" aria-hidden /> : <Pencil className="h-3.5 w-3.5" aria-hidden />}
      {editing ? "Done" : "Edit"}
    </button>
  );

  return (
    <>
      <nav aria-label="Shortcuts">
        {layout === "panel" ? (
          <>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Shortcuts</h3>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setEditing(true);
                  setOpen(true);
                }}
                className="min-h-8 cursor-pointer rounded-md px-1 text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                Edit pins
              </button>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {pinned.slice(0, 6).map(({ key, label, Icon, onClick }) => (
                <li key={key} className="min-w-0">
                  <button
                    type="button"
                    onClick={onClick}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2 py-1.5 text-left transition-transform active:scale-95 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <span className={`${TILE_ICON} !h-8 !w-8 ${tone(key)}`}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 line-clamp-2 text-sm font-semibold leading-tight text-zinc-900 dark:text-white">
                      {label}
                    </span>
                  </button>
                </li>
              ))}
              <li className="col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setEditing(false);
                    setOpen(true);
                  }}
                  aria-haspopup="dialog"
                  aria-expanded={open}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 text-xs font-bold uppercase tracking-wider text-zinc-500 hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-white"
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden />
                  All shortcuts
                </button>
              </li>
            </ul>
          </>
        ) : (
          <ul className="grid grid-cols-4 gap-2">
            {pinned.slice(0, 3).map(({ key, label, Icon, onClick }) => (
              <li key={key} className="min-w-0">
                {/* One icon over one line, tinted per module. */}
                <button
                  type="button"
                  onClick={onClick}
                  aria-label={label}
                  className="flex h-[52px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-1 shadow-2xs transition-transform active:scale-95 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <span className={`${TILE_ICON} !h-6 !w-6 ${tone(key)}`}>
                    <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={2.25} aria-hidden />
                  </span>
                  <span aria-hidden className="w-full truncate text-center text-xs font-bold leading-none">
                    {SHORT_LABEL[key] ?? label}
                  </span>
                </button>
              </li>
            ))}
            <li className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setEditing(false);
                  setOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={open}
                className="flex h-[52px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-1 text-zinc-700 shadow-2xs transition-transform active:scale-95 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <LayoutGrid className="h-[18px] w-[18px] shrink-0" aria-hidden />
                <span className="text-xs font-bold leading-none">More</span>
              </button>
            </li>
          </ul>
        )}
      </nav>

      {open ? (
        <BottomSheet
          onClose={() => setOpen(false)}
          overlayId="home-shortcuts"
          maxWidth="max-w-md"
          title="Shortcuts"
          subtitle="Find a shortcut or choose your pins."
        >
          <div className="space-y-4 pb-2">
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-zinc-500 focus-within:border-zinc-400 focus-within:bg-white dark:border-zinc-800 dark:bg-zinc-950/50 dark:focus-within:bg-zinc-900">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="sr-only">Search shortcuts</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search shortcuts"
                className="min-w-0 w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-500 dark:text-white dark:placeholder:text-zinc-400"
              />
            </label>

            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {editing
                  ? "Order is how they show: first 3 on phones, first 6 on wide screens."
                  : "Pins show on Home: three on phones, six on wide screens."}
              </p>
              {editButton}
            </div>

            {editing ? (
              <>
                <section aria-label="Your pins">
                  <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Your pins · {pinned.length} of {MAX}
                  </h3>
                  {pinned.length ? (
                    <ol className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                      {pinned.map(({ key, label, Icon }, i) => (
                        <li key={key}>
                          {i === 3 || i === 6 ? (
                            <p className="border-t border-dashed border-zinc-200 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                              {i === 3 ? "Below here: wide screens only" : "Below here: in this list only"}
                            </p>
                          ) : null}
                          <div
                            className={`flex min-h-12 items-center gap-2 px-2 ${i && i !== 3 && i !== 6 ? "border-t border-zinc-100 dark:border-zinc-800/60" : ""}`}
                          >
                            <span className="w-5 text-center text-xs font-bold text-zinc-500 tabular-nums dark:text-zinc-400">
                              {i + 1}
                            </span>
                            <span className={`${TILE_ICON} !h-8 !w-8 ${tone(key)}`}>
                              <Icon className="h-4 w-4" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</span>
                            <button
                              type="button"
                              onClick={() => move(key, -1)}
                              disabled={i === 0}
                              aria-label={`Move ${label} up`}
                              className="flex h-11 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 disabled:cursor-default disabled:opacity-30 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => move(key, 1)}
                              disabled={i === pinned.length - 1}
                              aria-label={`Move ${label} down`}
                              className="flex h-11 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 disabled:cursor-default disabled:opacity-30 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggle(key)}
                              aria-label={`Unpin ${label}`}
                              className="flex h-11 w-9 cursor-pointer items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                            >
                              <X className="h-4 w-4" aria-hidden />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="rounded-xl border border-dashed border-zinc-300 px-3 py-3 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                      No pins yet. Add some below.
                    </p>
                  )}
                </section>

                <section aria-label="Add a pin">
                  <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Add
                  </h3>
                  <ul>
                    {matches
                      .filter((item) => !chosen.includes(item.key))
                      .map(({ key, label, Icon }) => (
                        <li key={key}>
                          <button
                            type="button"
                            onClick={() => toggle(key)}
                            disabled={chosen.length >= MAX}
                            aria-label={`Pin ${label}`}
                            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold text-zinc-900 hover:bg-zinc-100 disabled:cursor-default disabled:opacity-50 dark:text-white dark:hover:bg-zinc-800"
                          >
                            <span className={`${TILE_ICON} !h-8 !w-8 ${tone(key)}`}>
                              <Icon className="h-4 w-4" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">{label}</span>
                            <Plus className="h-4 w-4" aria-hidden />
                          </button>
                        </li>
                      ))}
                  </ul>
                  {chosen.length >= MAX ? (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      All {MAX} pins used. Unpin one to add another.
                    </p>
                  ) : null}
                </section>

                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden />
                  Reset to default
                </button>
              </>
            ) : (
              <>
                {groups.map((group) => {
                  const items = group.keys
                    .map((key) => matches.find((item) => item.key === key))
                    .filter((item): item is HomeShortcut => Boolean(item));
                  if (!items.length) return null;
                  return (
                    <section key={group.label} aria-label={group.label}>
                      <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {group.label}
                      </h3>
                      <ul>
                        {items.map(({ key, label, Icon, onClick }) => {
                          const on = chosen.includes(key);
                          return (
                            <li key={key}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editing) toggle(key);
                                  else {
                                    setOpen(false);
                                    onClick();
                                  }
                                }}
                                aria-pressed={editing ? on : undefined}
                                disabled={editing && !on && chosen.length >= MAX}
                                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold text-zinc-900 hover:bg-zinc-100 disabled:opacity-50 dark:text-white dark:hover:bg-zinc-800"
                              >
                                <span className={`${TILE_ICON} !h-8 !w-8 ${tone(key)}`}>
                                  <Icon className="h-4 w-4" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">{label}</span>
                                {editing ? (
                                  on ? (
                                    <Check className="h-4 w-4" aria-hidden />
                                  ) : (
                                    <Plus className="h-4 w-4" aria-hidden />
                                  )
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </>
            )}
            {!matches.length ? (
              <p className="py-3 text-sm text-zinc-500 dark:text-zinc-400">No shortcuts found.</p>
            ) : null}
          </div>
        </BottomSheet>
      ) : null}
    </>
  );
}
