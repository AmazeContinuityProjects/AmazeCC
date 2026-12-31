"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, RefreshCcw } from "lucide-react";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import { WORKER_BASE } from "@/lib/workerBase";
import { FOCUS_RING } from "@/lib/uiTokens";
import { comingLaundryDays, roomInRange, roomNumber, type LaundryRow } from "@/lib/laundryDays";
import { SegmentedControl } from "../shared/primitives";

/**
 * Laundry days, served by the AmazeCC worker instead of unmessify's GitHub
 * Pages: the worker caches each file for six hours, so one upstream fetch
 * covers the campus.
 *
 * The remote names differ from the bundled copies in `public/data/laundry/`:
 * they are not gender-suffixed and use `CB`/`CG` for the combined blocks.
 */
const REMOTE: Record<Gender, Record<string, string>> = {
  Male: { A: "A", C: "CB", D1: "D1", D2: "D2", E: "E" },
  Female: { B: "B", C: "CG" },
};

type Gender = "Male" | "Female";
interface Place {
  gender: Gender;
  block: string;
  room: string;
}

/** What the student picked themselves, kept so they pick only once. */
const PICK_KEY = "laundry_place";

const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

type HostelInfo = {
  gender?: string;
  isHosteller?: boolean;
  blockName?: string;
  roomNo?: string;
};

interface LaundryScheduleProps {
  hostelData: unknown;
  handleHostelDetailsFetch: () => Promise<void>;
}

function hostelInfoOf(value: unknown): HostelInfo | undefined {
  if (typeof value !== "object" || value === null || !("hostelInfo" in value)) return undefined;
  const info: unknown = (value as Record<string, unknown>)["hostelInfo"];
  if (typeof info !== "object" || info === null) return undefined;
  const fields = info as Record<string, unknown>;
  const stringField = (key: string): string | undefined => {
    const field: unknown = fields[key];
    return typeof field === "string" ? field : undefined;
  };
  return {
    gender: stringField("gender"),
    isHosteller: typeof fields.isHosteller === "boolean" ? fields.isHosteller : undefined,
    blockName: stringField("blockName"),
    roomNo: stringField("roomNo"),
  };
}

export default function LaundrySchedule({ hostelData, handleHostelDetailsFetch }: LaundryScheduleProps) {
  const info = hostelInfoOf(hostelData);
  if (!info?.isHosteller) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-text-muted">
        <p className="text-sm font-medium">You are not registered as a Hosteller.</p>
        <button
          onClick={handleHostelDetailsFetch}
          className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <RefreshCcw className="mr-1 inline h-4 w-4" /> Reload Data
        </button>
      </div>
    );
  }
  return <LaundryDays info={info} />;
}

function LaundryDays({ info }: { info: HostelInfo }) {
  const fromVtop = useMemo<Place>(
    () => ({
      gender: info.gender?.toLowerCase() === "female" ? "Female" : "Male",
      block: info.blockName?.split(" ")[0] ?? "",
      room: String(info.roomNo ?? ""),
    }),
    [info.gender, info.blockName, info.roomNo],
  );
  const [picked, setPicked] = useState<Place | null>(() => {
    const saved = getTypedStorageItem(PICK_KEY) as Place | null;
    return saved && REMOTE[saved.gender] ? saved : null;
  });
  const [picking, setPicking] = useState(false);
  const [rows, setRows] = useState<LaundryRow[]>([]);
  const [openDay, setOpenDay] = useState<number | null>(null);

  const { gender, block, room } = picked ?? fromVtop;
  const known = Boolean(REMOTE[gender][block]);
  const pick = (change: Partial<Place>) => {
    const next = { gender, block, room, ...change };
    if (!REMOTE[next.gender][next.block]) next.block = change.gender ? Object.keys(REMOTE[next.gender])[0] : next.block;
    setPicked(next);
    setTypedStorageItem(PICK_KEY, next);
    // Without this, choosing a block would close the pickers before the room.
    setPicking(true);
  };

  useEffect(() => {
    setRows([]);
    setOpenDay(null);
    const remote = REMOTE[gender][block];
    if (!remote) return;
    const file = `VITC-${block}-${gender[0]}-L.json`;
    // A slow answer for the last block must not replace this one's list.
    let current = true;
    let fresh = false;
    const show = (data: { list?: LaundryRow[] } | null) => {
      if (current && data?.list?.length) setRows(data.list);
    };
    const cached = getTypedStorageItem(file) as { list?: LaundryRow[] } | null;
    if (cached?.list?.length) show(cached);
    else
      fetch(`/data/laundry/${file}`)
        .then((res) => res.json())
        .then((data) => {
          if (!fresh) show(data);
        })
        .catch(() => {});
    fetch(`${WORKER_BASE}/unmessify/VITC-${remote}-L.json`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!data?.list?.length) return;
        fresh = true;
        show(data);
        setTypedStorageItem(file, data);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [gender, block]);

  const now = new Date();
  const today = now.getDate();
  const roomNo = roomNumber(room);
  const coming = comingLaundryDays(rows, roomNo, now);
  const next = coming[0];
  const isToday = next && next.date.getMonth() === now.getMonth() && next.date.getDate() === today;

  const leadingBlanks = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const rangesOn = (day: number) => rows.filter((r) => Number.parseInt(r.Date, 10) === day).map((r) => r.RoomNumber);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-title text-[28px] sm:text-[36px] font-extrabold text-text-heading tracking-tight leading-[1.05]">
          Laundry
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-text-secondary">
            {known ? `Block ${block}${room ? ` · Room ${room}` : ""}` : "Pick your block to see your days"}
          </span>
          {known ? (
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              aria-expanded={picking}
              className="hit-expand relative cursor-pointer font-semibold text-primary underline underline-offset-4"
            >
              {picking ? "Done" : "Change"}
            </button>
          ) : null}
        </div>
      </div>

      {picking || !known ? (
        <div className="space-y-3">
          <SegmentedControl
            grow
            options={[
              { value: "Male" as Gender, label: "Men's" },
              { value: "Female", label: "Women's" },
            ]}
            value={gender}
            onChange={(g) => pick({ gender: g })}
          />
          <SegmentedControl
            grow
            options={Object.keys(REMOTE[gender]).map((b) => ({ value: b, label: b, title: `Block ${b}` }))}
            value={block}
            onChange={(b) => pick({ block: b })}
          />
          <input
            type="text"
            inputMode="numeric"
            aria-label="Room number"
            placeholder="Room number, e.g. 405"
            value={room}
            onChange={(e) => pick({ room: e.target.value })}
            className="min-h-11 w-full rounded-xl border border-border-ink bg-surface px-4 text-base text-text-primary focus:outline-none focus:ring-2 focus:ring-border-ink"
          />
        </div>
      ) : null}

      {known ? (
        <div className="rounded-2xl border-2 border-border-ink bg-surface p-5 shadow-brutal-sm">
          {next ? (
            <>
              <p className="text-sm text-text-muted">Your next laundry day</p>
              <p className="mt-1 font-title text-3xl font-extrabold text-text-heading">
                {isToday ? "Today" : dayLabel(next.date)}
              </p>
              <p className="mt-2 text-sm text-text-secondary">Rooms {next.range}. Drop your bag before 5:00 PM.</p>
              {coming.length > 1 ? (
                <p className="mt-3 border-t border-border-muted pt-3 text-sm text-text-muted">
                  Then{" "}
                  {coming
                    .slice(1, 4)
                    .map((c) => dayLabel(c.date))
                    .join(" · ")}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-text-secondary">
              {rows.length === 0
                ? "This block's list hasn't loaded. Check your connection and open this page again."
                : roomNo === null
                  ? "Add your room number to see your days."
                  : `Room ${room} isn't on Block ${block}'s list. Check the room number.`}
            </p>
          )}
        </div>
      ) : null}

      {known && rows.length > 0 ? (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 font-title text-base font-bold text-text-heading">
            <CalendarDays size={16} className="text-primary" aria-hidden />
            {now.toLocaleDateString("en-GB", { month: "long" })}
          </h2>
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i} className="py-1 text-xs font-semibold text-text-muted" aria-hidden>
                {d}
              </span>
            ))}
            {Array.from({ length: leadingBlanks }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const mine = rangesOn(day).some((r) => roomInRange(roomNo, r));
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setOpenDay(day === openDay ? null : day)}
                  aria-pressed={day === openDay}
                  aria-label={`${day}${mine ? ", your laundry day" : ""}${day === today ? ", today" : ""}`}
                  className={`min-h-11 cursor-pointer rounded-xl border font-semibold ${FOCUS_RING} ${
                    mine
                      ? "border-border-ink bg-secondary text-secondary-foreground"
                      : day === openDay
                        ? "border-border-ink text-text-primary"
                        : "border-transparent text-text-secondary"
                  } ${day === today ? "underline decoration-2 underline-offset-4" : ""}`}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-text-muted" aria-live="polite">
            {openDay === null
              ? "Your days are filled in. Tap any day to see its rooms."
              : rangesOn(openDay).length > 0
                ? `Day ${openDay}: rooms ${rangesOn(openDay).join(", ")}`
                : `Day ${openDay}: no laundry`}
          </p>
          <p className="text-xs text-text-muted">Data from unmessify</p>
        </div>
      ) : null}
    </div>
  );
}
