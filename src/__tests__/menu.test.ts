import { describe, expect, it, vi } from "vitest";
import { getMenu, type NavContext } from "@/lib/navigation/registry";

const ctx: NavContext = {
  selectTab: vi.fn(),
  isHosteller: true,
};

describe("getMenu (simpler-app unified menu)", () => {
  it("groups entries into Attendance, Academics, Campus, and Account", () => {
    const groups = getMenu(ctx);
    expect(groups.map((g) => g.id)).toEqual(["attendance", "academics", "campus", "account"]);
  });

  it("includes Skip plan under Attendance and excludes retired pages", () => {
    const allIds = getMenu(ctx).flatMap((g) => g.items.map((item) => item.id));
    expect(allIds).toContain("tools-attendance-predictor");
    expect(allIds).toContain("calendar");
    expect(allIds).toContain("hostel-mess");
    expect(allIds).toContain("hostel-laundry");

    for (const removed of [
      "payments",
      "libraries",
      "events",
      "friend-finder",
      "paper-scanner",
      "student-report",
      "more",
      "tools-tasks",
      "tools-qbank",
      "tools-social",
      "hostel-overview",
      "hostel-leave",
      "hostel-counselling",
    ]) {
      expect(allIds).not.toContain(removed);
    }
  });
});
