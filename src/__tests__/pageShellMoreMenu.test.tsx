import { describe, expect, it } from "vitest";
import { hasVisibleText } from "@/components/custom/shared/primitives/PageShell";

describe("More menu captions", () => {
  it("treats a labelled button as labelled", () => {
    expect(
      hasVisibleText(
        <button type="button" title="Academic circulars">
          <svg aria-hidden />
          Circulars
        </button>,
      ),
    ).toBe(true);
  });
  it("treats an icon-only button as needing a caption", () => {
    expect(
      hasVisibleText(
        <button type="button" title="Reload">
          <svg aria-hidden />
          <span className="sr-only">Reload</span>
        </button>,
      ),
    ).toBe(false);
  });
});
