import { afterEach, describe, expect, it, vi } from "vitest";
import { reportDetails, shareReport } from "@/lib/screenCapture";

afterEach(() => vi.restoreAllMocks());

describe("bug report sharing", () => {
  it("writes the note, screen, build and device", () => {
    const text = reportDetails({
      message: " Calendar dots missing ",
      screen: "attendance / calendar",
      build: "abc123",
      theme: "Dark",
    });
    expect(text).toContain("AmazeCC report: Calendar dots missing");
    expect(text).toContain("Screen: attendance / calendar");
    expect(text).toContain("Build: abc123");
    expect(text).toMatch(/Device: .* · Dark/);
  });

  it("uses the share sheet when files can be shared", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share, canShare: () => true });
    const how = await shareReport(new Blob(["x"], { type: "image/png" }), "details");
    expect(how).toBe("shared");
    expect(share.mock.calls[0][0].files).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it("saves the image and copies the text when sharing files is not possible", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const how = await shareReport(new Blob(["x"], { type: "image/png" }), "details");
    expect(how).toBe("saved");
    expect(writeText).toHaveBeenCalledWith("details");
    vi.unstubAllGlobals();
  });
});
