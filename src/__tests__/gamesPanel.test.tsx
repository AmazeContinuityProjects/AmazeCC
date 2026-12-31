import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import GamesPanel from "@/components/custom/games/GamesPanel";
import { resolveScreen } from "@/lib/designSystem";

describe("GamesPanel (redesign extra, both design systems)", () => {
  it("plays a tic-tac-toe move and resets", () => {
    render(<GamesPanel />);
    expect(screen.getByText("Next: X")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Cell 1"));
    expect(screen.getByLabelText("Cell 1 X")).toBeTruthy();
    expect(screen.getByText("Next: O")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Reset game"));
    expect(screen.getByText("Next: X")).toBeTruthy();
  });

  it("home screen games feature is default-off and can be enabled per decision", () => {
    const neoDefault = resolveScreen("home", "neobrutalism");
    const classicDefault = resolveScreen("home", "classic");
    expect(neoDefault?.features).toContain("games");
    expect(neoDefault?.enabledFeatures).not.toContain("games");
    expect(classicDefault?.enabledFeatures).not.toContain("games");

    const enabled = resolveScreen("home", "classic", { games: { enabled: true } });
    expect(enabled?.enabledFeatures).toContain("games");
  });
});
