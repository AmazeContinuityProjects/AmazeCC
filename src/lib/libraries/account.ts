import { getTypedStorageItem, removeTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import type { BookDetail, BookResult, Loan, PatronPages, SearchIndex } from "./koha";

/**
 * VIT's library, through our API. VIT shows its catalogue only to signed-in
 * students, so a search sends the library login saved on this device.
 */

export class LibraryLoginError extends Error {}

export interface LibraryLogin {
  card: string;
  password: string;
}

export function savedLibraryLogin(): LibraryLogin | null {
  const card = String(getTypedStorageItem("koha_card") ?? "").trim();
  const password = String(getTypedStorageItem("koha_password") ?? "");
  return card && password ? { card, password } : null;
}

// A refused login is not sent again until it changes: search runs while typing,
// and repeated wrong logins can lock a library card.
let refused = "";
const REFUSED = "The library did not accept your card number and password. Check them on the Libraries page.";
const mark = (l: LibraryLogin) => `${l.card}\0${l.password}`;

async function call<T>(run: () => Promise<T>, login?: LibraryLogin): Promise<T> {
  try {
    return await run();
  } catch (e) {
    const status = (e as { status?: number })?.status;
    if (status === 401) {
      if (login) refused = mark(login);
      throw new LibraryLoginError(REFUSED);
    }
    if (status === 404) throw new Error("The library is not connected yet. It needs an update on our side.");
    throw e;
  }
}

async function request(path: string, opts: Record<string, unknown>) {
  const { apiRequest } = await import("@/lib/sync-engine/request-layer");
  return apiRequest(path, opts);
}

/** Fired on `window` when the list of borrowed books changes. */
export const LOANS_EVENT = "amazecc-library-loans";

/** Null when the library has not told us yet, which is not the same as "no books". */
export function savedLoans(): Loan[] | null {
  const loans = getTypedStorageItem("koha_loans");
  return Array.isArray(loans) ? loans : null;
}

const DAY_MS = 86_400_000;

/** When the account was last read, or null. */
export function libraryCheckedAt(): number | null {
  return Number(getTypedStorageItem("koha_checked_at")) || null;
}

/** Reads the account again once a day, so due dates stay right without opening the page. */
export async function refreshLibraryDaily(now = Date.now()): Promise<void> {
  const login = savedLibraryLogin();
  // Only for students who signed in here before: their pages are saved.
  if (!login || !getTypedStorageItem("koha_patron_pages")) return;
  const tried = Math.max(libraryCheckedAt() ?? 0, Number(getTypedStorageItem("koha_tried_at")) || 0);
  if (now - tried < DAY_MS) return;
  // Marked first, so a refused login is tried once a day at most.
  setTypedStorageItem("koha_tried_at", now);
  await signInToLibrary(login).catch(() => {});
}

/** Signs in, then keeps the login and the account pages on this device. */
export async function signInToLibrary(login: LibraryLogin) {
  const res = await call(() => request("koha/patron", { method: "POST", body: { ...login } }), login);
  refused = "";
  const pages = (res?.pages ?? {}) as PatronPages;
  setTypedStorageItem("koha_card", login.card);
  setTypedStorageItem("koha_password", login.password);
  setTypedStorageItem("koha_patron_pages", pages);
  // An API without the update sends no list at all.
  const loans: Loan[] | null = Array.isArray(res?.loans) ? res.loans : null;
  if (loans) setTypedStorageItem("koha_loans", loans);
  else removeTypedStorageItem("koha_loans");
  setTypedStorageItem("koha_checked_at", Date.now());
  window.dispatchEvent(new Event(LOANS_EVENT));
  return { info: (res?.info ?? {}) as Record<string, string>, pages, loans };
}

export function signOutOfLibrary(): void {
  removeTypedStorageItem("koha_password");
  removeTypedStorageItem("koha_patron_pages");
  removeTypedStorageItem("koha_loans");
  removeTypedStorageItem("koha_checked_at");
  removeTypedStorageItem("koha_tried_at");
  window.dispatchEvent(new Event(LOANS_EVENT));
}

export async function searchLibrary(
  q: string,
  {
    idx = "kw",
    offset = 0,
    count = 20,
    signal,
  }: { idx?: SearchIndex; offset?: number; count?: number; signal?: AbortSignal } = {},
): Promise<{ books: BookResult[]; total: number }> {
  const login = savedLibraryLogin();
  if (!login)
    throw new LibraryLoginError(
      "VIT now shows its catalogue only after a library login. Sign in on the Libraries page, under Library Account.",
    );
  if (refused === mark(login)) {
    throw new LibraryLoginError(REFUSED);
  }
  const res = await call(
    () => request("koha/search", { method: "POST", body: { ...login, q, idx, offset, count }, signal }),
    login,
  );
  return { books: Array.isArray(res?.books) ? res.books : [], total: Number(res?.total) || 0 };
}

export async function libraryBook(id: string | number): Promise<BookDetail | null> {
  const res = await call(() => request("koha/detail", { method: "GET", query: { biblionumber: String(id) } }));
  return res?.book ?? null;
}
