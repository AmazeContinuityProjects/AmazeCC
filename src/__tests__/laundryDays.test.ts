import { describe, expect, it } from "vitest";
import { comingLaundryDays, roomInRange, roomNumber } from "@/lib/laundryDays";

const rows = [
  { Date: "1", RoomNumber: "112 - 336" },
  { Date: "2", RoomNumber: "337 - 542" },
  { Date: "14", RoomNumber: "112 - 336" },
  { Date: "31", RoomNumber: "112 - 336" },
];
const days = (now: Date) =>
  comingLaundryDays(rows, 217, now).map((d) => `${d.date.getMonth() + 1}/${d.date.getDate()}`);

describe("laundry days", () => {
  it("counts today and runs on into next month", () => {
    expect(days(new Date(2026, 11, 14, 23))).toEqual(["12/14", "12/31", "1/1", "1/14", "1/31"]);
    expect(days(new Date(2026, 11, 31))[1]).toBe("1/1");
  });
  it("skips days a month does not have", () => {
    expect(days(new Date(2027, 0, 31))).toEqual(["1/31", "2/1", "2/14"]);
  });
  it("matches rooms by range and copes with bad input", () => {
    expect(roomInRange(roomNumber("A-336"), "112 - 336")).toBe(true);
    expect(roomInRange(roomNumber("none"), "112 - 336")).toBe(false);
    expect(roomInRange(217, "")).toBe(false);
  });
});
