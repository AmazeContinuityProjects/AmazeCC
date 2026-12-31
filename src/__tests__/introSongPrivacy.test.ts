import { afterEach, expect, it, vi } from "vitest";
import { fetchResolvedIntroSong } from "@/lib/introSong/gate";

afterEach(() => vi.unstubAllGlobals());

it("never sends the student's number while intro songs are switched off", async () => {
  localStorage.clear();
  const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ enabled: false })));
  vi.stubGlobal("fetch", fetchMock);
  expect(await fetchResolvedIntroSong("00XXX0000")).toBeNull();
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["https://api.amazecc.com/api/settings/intro-song"]);
});
