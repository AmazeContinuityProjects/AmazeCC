import { beforeEach, describe, expect, it } from "vitest";
import { readLeaveTemplates, removeLeaveTemplate, saveLeaveTemplate } from "@/lib/leaveTemplates";

describe("leave templates", () => {
  beforeEach(() => localStorage.clear());

  it("saves newest first, replaces by name and removes", () => {
    saveLeaveTemplate({ name: "Home", type: "Home", place: "Madurai", reason: "Family" });
    saveLeaveTemplate({ name: "Mall", type: "Outing", place: "Phoenix", reason: "Shopping" });
    let list = saveLeaveTemplate({ name: "home", type: "Home", place: "Trichy", reason: "Family" });
    expect(list.map((t) => [t.name, t.place])).toEqual([
      ["home", "Trichy"],
      ["Mall", "Phoenix"],
    ]);
    list = removeLeaveTemplate(list[1].id);
    expect(readLeaveTemplates().map((t) => t.name)).toEqual(["home"]);
  });

  it("names an unnamed template from its type and place, and ignores junk", () => {
    expect(saveLeaveTemplate({ name: " ", type: "Outing", place: "Beach", reason: "Walk" })[0].name).toBe(
      "Outing to Beach",
    );
    localStorage.setItem("amazecc-leave-templates", JSON.stringify([{ id: 1 }, "x"]));
    expect(readLeaveTemplates()).toEqual([]);
  });
});
