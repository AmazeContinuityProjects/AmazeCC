import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sync-engine/request-layer", () => ({ apiRequest }));

import {
  refreshLibraryDaily,
  savedLibraryLogin,
  savedLoans,
  searchLibrary,
  signInToLibrary,
  signOutOfLibrary,
} from "@/lib/libraries/account";

describe("library login", () => {
  beforeEach(() => {
    localStorage.clear();
    apiRequest.mockReset();
  });

  it("asks for a login before searching, without calling the server", async () => {
    await expect(searchLibrary("algo")).rejects.toThrow(/only after a library login/);
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it("saves the login after a good sign-in, searches with it, and forgets it on sign-out", async () => {
    apiRequest.mockResolvedValueOnce({ success: true, info: { name: "A" }, pages: { charges: {} } });
    await signInToLibrary({ card: "C1", password: "p" });
    apiRequest.mockResolvedValueOnce({ books: [{ title: "T" }], total: 1 });
    expect((await searchLibrary("algo")).total).toBe(1);
    expect(apiRequest.mock.calls[1][1]).toMatchObject({
      method: "POST",
      body: { card: "C1", password: "p", q: "algo" },
    });
    signOutOfLibrary();
    expect(savedLibraryLogin()).toBeNull();
  });

  it("does not send a refused login twice while typing", async () => {
    localStorage.setItem("koha_card", "C2");
    localStorage.setItem("koha_password", "wrong");
    apiRequest.mockRejectedValue(Object.assign(new Error("no"), { status: 401 }));
    await expect(searchLibrary("a")).rejects.toThrow(/did not accept/);
    await expect(searchLibrary("al")).rejects.toThrow(/did not accept/);
    expect(apiRequest).toHaveBeenCalledTimes(1);
  });

  it("keeps borrowed books, and reads them again once a day only", async () => {
    await refreshLibraryDaily();
    expect(apiRequest).not.toHaveBeenCalled();
    apiRequest.mockResolvedValue({ info: {}, pages: { charges: {} }, loans: [{ title: "T", due: "2027-01-05" }] });
    await signInToLibrary({ card: "C3", password: "p" });
    expect(savedLoans()).toHaveLength(1);
    await refreshLibraryDaily();
    expect(apiRequest).toHaveBeenCalledTimes(1);
    await refreshLibraryDaily(Date.now() + 86_400_001);
    expect(apiRequest).toHaveBeenCalledTimes(2);
    // A server without the update sends no list: unknown, not "no books".
    apiRequest.mockResolvedValue({ info: {}, pages: { charges: {} } });
    await signInToLibrary({ card: "C3", password: "p" });
    expect(savedLoans()).toBeNull();
    signOutOfLibrary();
    expect(savedLoans()).toBeNull();
  });
});
