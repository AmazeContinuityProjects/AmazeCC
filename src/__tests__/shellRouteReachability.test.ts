import { describe, expect, it } from "vitest";
import { getModuleRegistry } from "@/lib/navigation/registry";
import { getShellExperience, listShellExperiences } from "@/lib/ui-engine/core/shells";

const ctx = {
  setActiveTab: () => {},
  selectTab: () => {},
  setSettingsOpen: () => {},
  setActiveProfileSubTab: () => {},
};

describe("shell/route reachability smoke", () => {
  it("exposes three real shell experiences", () => {
    const shells = listShellExperiences().map((s) => s.designSystemId);
    expect(shells).toEqual(["classic", "neobrutalism", "minimalist"]);
    expect(getShellExperience("classic").shellId).toBe("classic");
    expect(getShellExperience("neobrutalism").shellId).toBe("anas");
    expect(getShellExperience("minimalist").shellId).toBe("unicc");
  });

  it("surfaces more and feedback in App Library search", () => {
    const registry = getModuleRegistry(ctx);
    const more = registry.find((e) => e.id === "more");
    const feedback = registry.find((e) => e.id === "feedback");
    expect(more?.surfaces.appLibrarySearch).toBe(true);
    expect(feedback?.surfaces.appLibrarySearch).toBe(true);
  });
});
