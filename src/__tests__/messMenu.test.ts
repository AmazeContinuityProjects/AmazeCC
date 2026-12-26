import { describe, expect, it } from "vitest";
import { mealItems, mealNow, messMenuFile, messReminders } from "@/lib/messMenu";

const menu = [
  {
    Day: "Friday",
    Lunch: "1. Phulka + Dal (Weeks 1 & 3) / Phulka + Paneer (Weeks 2 & 4)\n2. White Rice",
    Dinner: "1. Dosa",
  },
];

describe("mess menu", () => {
  it("picks the menu file and the dishes of that week", () => {
    expect(messMenuFile({ gender: "Female", messInfo: "NON VEG" })).toBe("VITC-W-N.json");
    expect(messMenuFile({})).toBe("VITC-M-V.json");
    expect(mealItems(menu, new Date(2026, 11, 25), "Lunch")).toBe("Phulka + Paneer · White Rice");
    expect(mealItems(menu, new Date(2026, 11, 24), "Lunch")).toBe("");
  });

  it("reminds before lunch and dinner, only for what is still to come", () => {
    const plan = messReminders(menu, new Date(2026, 11, 25, 13, 0), 7);
    expect(plan.map((r) => [r.title, r.at, r.body])).toEqual([
      ["Dinner at the mess", new Date(2026, 11, 25, 19, 0), "Dosa"],
    ]);
  });

  it("knows what is served now, what is next, and that late at night means tomorrow", () => {
    const at = (h: number, m: number) => mealNow(new Date(2026, 11, 31, h, m));
    expect(at(8, 35)).toMatchObject({ name: "Breakfast", serving: true, note: "Ends in 25m" });
    expect(at(9, 0)).toMatchObject({ name: "Lunch", serving: false, note: "Starts in 3h 30m" });
    const late = at(21, 0);
    expect(late).toMatchObject({ name: "Breakfast", serving: false, tomorrow: true, note: "Starts in 10h 30m" });
    expect(late.day).toEqual(new Date(2027, 0, 1));
  });
});
