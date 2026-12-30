/** One row of a block's laundry list: a day of the month and a room range. */
export interface LaundryRow {
  Date: string;
  RoomNumber: string;
}

/** "Room 217" → 217; null when there is no number in it. */
export function roomNumber(room: string): number | null {
  const m = room.match(/\d+/);
  return m ? Number(m[0]) : null;
}

export function roomInRange(room: number | null, range: unknown): boolean {
  if (room === null || typeof range !== "string") return false;
  const [start, end] = (range.match(/\d+/g) ?? []).map(Number);
  return end !== undefined && room >= start && room <= end;
}

/**
 * The room's coming laundry days, soonest first, today included. The list
 * repeats every month, so near the end of one it runs on into the next.
 */
export function comingLaundryDays(
  rows: readonly LaundryRow[],
  room: number | null,
  now: Date,
): { date: Date; range: string }[] {
  const mine = rows.filter((r) => roomInRange(room, r.RoomNumber));
  const out: { date: Date; range: string }[] = [];
  for (const offset of [0, 1]) {
    for (const row of mine) {
      const day = Number.parseInt(row.Date, 10);
      const date = new Date(now.getFullYear(), now.getMonth() + offset, day);
      // The 31st does not exist in every month.
      if (date.getDate() !== day) continue;
      if (offset === 0 && day < now.getDate()) continue;
      out.push({ date, range: row.RoomNumber });
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}
