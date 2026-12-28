import { describe, expect, it } from "vitest";
import type { DesignSystemId } from "@/lib/designSystem/types";
import { isNavEntryEnabled } from "@/lib/navigation/navGating";
import { getShellExperience, listShellExperiences } from "@/lib/ui-engine/core/shells";

describe("shell experience registry", () => {
  it("maps each persisted design system to its complete shell identity", () => {
    const expected: Record<
      DesignSystemId,
      { shellId: string; label: string; navigationLayout: string; companionLayout: string }
    > = {
      classic: {
        shellId: "classic",
        label: "Classic",
        navigationLayout: "sidebar-rounded",
        companionLayout: "floating-bottom",
      },
      neobrutalism: {
        shellId: "anas",
        label: "Anas Neobrutalism",
        navigationLayout: "sidebar-modern",
        companionLayout: "floating-bottom",
      },
      minimalist: {
        shellId: "unicc",
        label: "UniCC Minimalist / Nostalgic",
        navigationLayout: "horizontal-tabs",
        companionLayout: "inline-content",
      },
    };

    for (const [designSystemId, shell] of Object.entries(expected) as [
      DesignSystemId,
      (typeof expected)[DesignSystemId],
    ][]) {
      expect(getShellExperience(designSystemId)).toMatchObject({ designSystemId, ...shell });
    }
  });

  it("lists experiences in stable persisted design-system order", () => {
    expect(listShellExperiences().map((experience) => experience.shellId)).toEqual(["classic", "anas", "unicc"]);
  });

  it("covers every persisted design-system id without gaps", () => {
    const persistedDesignSystemIds: DesignSystemId[] = ["classic", "neobrutalism", "minimalist"];
    const listedDesignSystemIds = listShellExperiences().map((experience) => experience.designSystemId);

    expect([...listedDesignSystemIds].sort()).toEqual([...persistedDesignSystemIds].sort());
    for (const id of persistedDesignSystemIds) {
      expect(getShellExperience(id).designSystemId).toBe(id);
    }
  });

  it("keeps shared primary routes reachable in every shell through the existing gate map", () => {
    const primaryRouteIds = ["home", "calendar", "academics", "hostel", "profile", "libraries"];

    for (const experience of listShellExperiences()) {
      for (const routeId of primaryRouteIds) {
        expect(isNavEntryEnabled(routeId, experience.designSystemId, {})).toBe(true);
      }
    }
  });
});
