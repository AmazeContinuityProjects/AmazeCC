import { describe, expect, it } from "vitest";
import { getModuleRegistry, getPinLabel, quickPinTabs } from "@/lib/navigation/registry";

describe("the menu", () => {
  it("puts About us in the account group on its own", () => {
    const about = getModuleRegistry().find((entry) => entry.id === "about");
    expect(about?.label).toBe("About us");
    expect(about?.group).toBe("Account");
    expect(about?.surfaces.sidebar).toBe(true);
    expect(about?.target).toEqual({ kind: "tab", tab: "about" });
  });

  it("keeps the shortened Free Classroom label everywhere it is shown", () => {
    const freeClass = getModuleRegistry().find((entry) => entry.id === "free-class");
    expect(freeClass?.label).toBe("Free Classroom");
    expect(freeClass?.pinLabel).toBe("Free Classroom");
    expect(getPinLabel("free-class")).toBe("Free Classroom");
    expect(quickPinTabs.find((pin) => pin.id === "free-class")?.label).toBe("Free Classroom");
  });
});
