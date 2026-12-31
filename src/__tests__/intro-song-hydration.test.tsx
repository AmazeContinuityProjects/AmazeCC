/**
 * Guards hydration safety for the intro-song gate.
 *
 * The component must not read browser-only state during the initial render
 * (localStorage), otherwise server HTML and first client render diverge.
 * Intro song config is resolved asynchronously from the API after mount.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

describe("IntroSong hydration safety", () => {
  beforeAll(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 404 })));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("renders no audio element on the server", async () => {
    const { default: IntroSong } = await import("../lib/introSong/IntroSong");
    expect(renderToString(<IntroSong authorizedId="" />)).not.toContain("<audio");
  });

  it("server output is empty (no client-only state in initial render)", async () => {
    const { default: IntroSong } = await import("../lib/introSong/IntroSong");
    const html = renderToString(<IntroSong authorizedId="25BLC1081" />);
    expect(html).toBe("");
  });
});
