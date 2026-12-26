import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { StatTile } from "../components/custom/shared/primitives/Surfaces";

afterEach(cleanup);

describe("attendance meter", () => {
  it("keeps the 75% marker fixed and changes arc color at 75%", () => {
    const view = render(<StatTile label="Attendance" value="0%" sub="0/5 attended" meter={{ value: 0, target: 90 }} />);
    let meter = screen.getByRole("meter", { name: "0% of classes attended; ring marker indicates 75%" });
    expect(meter.getAttribute("aria-valuenow")).toBe("0");
    expect(meter.querySelector("[data-attendance-arc]")?.getAttribute("stroke-opacity")).toBe("0");
    const marker = meter.querySelector('[data-target-tick="75"]');
    expect(marker?.getAttribute("x1")).toBe("36");
    expect(marker?.getAttribute("y1")).toBe("1.5");
    expect(marker?.getAttribute("y2")).toBe("8.5");

    view.rerender(<StatTile label="Attendance" value="42%" sub="18/43 attended" meter={{ value: 42, target: 90 }} />);
    meter = screen.getByRole("meter", { name: "42% of classes attended; ring marker indicates 75%" });
    expect(meter.querySelector("[data-attendance-arc]")?.getAttribute("class")).toContain("text-coral");
    expect(meter.querySelector('[data-target-tick="75"]')).toBeTruthy();
    expect(view.container.textContent).not.toMatch(/target|below 75/i);

    view.rerender(<StatTile label="Attendance" value="75%" sub="3/4 attended" meter={{ value: 75, target: 90 }} />);
    meter = screen.getByRole("meter", { name: "75% of classes attended; ring marker indicates 75%" });
    expect(meter.querySelector("[data-attendance-arc]")?.getAttribute("class")).toContain("text-teal");
    expect(meter.querySelector('[data-target-tick="75"]')).toBeTruthy();
  });
});
