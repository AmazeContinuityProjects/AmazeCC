import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";

describe("NewYearGate gating", () => {
  it("only renders in the post-intro workspace branch, for existing sessions", () => {
    const ws = readFileSync("src/components/custom/app/AuthenticatedWorkspace.tsx", "utf8");
    expect(ws).toContain("<NewYearGate enabled={isLoggedIn || demoMode} />");
    // The gate must not appear in the intro hero branch (first runs).
    const heroIdx = ws.indexOf("<AppIntroExperience");
    const gateIdx = ws.indexOf("<NewYearGate");
    expect(gateIdx).toBeGreaterThan(heroIdx);
  });

  it("is one-shot per calendar year and dismissible", () => {
    const src = readFileSync("src/components/custom/app/NewYearWelcome.tsx", "utf8");
    expect(src).toContain('const SEEN_KEY = "ny2027-seen"');
    expect(src).toContain("localStorage.getItem(SEEN_KEY)");
    expect(src).toContain('e.key === "Escape"');
    expect(src).toContain("prefersReducedMotion()");
  });
});
