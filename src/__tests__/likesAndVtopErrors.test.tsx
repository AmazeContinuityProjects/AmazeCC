import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sync-engine", () => ({ api, syncEngine: { sync: vi.fn() } }));
import CommunityFeed from "@/components/custom/clubs/CommunityFeed";
import TransportRegistration from "@/components/custom/dayscholar/TransportRegistration";

let box: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.clearAllMocks();
});
const show = async (ui: React.ReactElement) => {
  await act(async () => root.render(ui));
  await act(async () => {});
};

describe("liking a club post", () => {
  it("sends the student's VTOP sign-in with the like", async () => {
    const post = { id: "p1", club_id: "c", content: "Hello", promote_count: "3", has_promoted: false };
    api.mockImplementation(async (path: string) => {
      if (path.endsWith("/promote")) return { success: true, promoted: true };
      return { ok: true, json: async () => (path === "events" ? [] : { success: true, feed: [post] }) };
    });
    await show(<CommunityFeed IDs={{ VtopUsername: "25BCE0001" }} />);
    const like = [...box.querySelectorAll("button")].find((b) => /3 Promotes/.test(b.textContent ?? ""));
    expect(like).toBeTruthy();
    await act(async () => like!.click());
    const call = api.mock.calls.find(([path]) => path === "club-admin/feed/promote");
    expect(call?.[1]).toMatchObject({ auth: "vtop", body: { post_id: "p1" } });
    expect(box.textContent).toMatch(/4 Promotes/);
  });
});

describe("bus registration", () => {
  it("never calls a failed read 'no bus registration'", async () => {
    await show(<TransportRegistration data={null} loading={false} />);
    expect(box.textContent).toMatch(/not loaded yet/i);
    expect(box.textContent).not.toMatch(/No bus registration/);
    await show(<TransportRegistration data={{ hasRegistration: false }} loading={false} />);
    expect(box.textContent).toMatch(/No bus registration/);
  });
});
