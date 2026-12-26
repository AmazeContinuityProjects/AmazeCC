import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AccountPages, { plainDate } from "@/components/custom/libraries/AccountPages";
import AccountScreen, { checkedWords } from "@/components/custom/libraries/AccountScreen";

afterEach(cleanup);

const base = {
  connected: true,
  name: "",
  card: "C1",
  password: "p",
  setCard: vi.fn(),
  setPassword: vi.fn(),
  busy: false,
  error: null,
  loans: null,
  pages: {},
  checkedAt: null,
  onLogin: vi.fn(),
  onLogout: vi.fn(),
};

describe("library account screen", () => {
  it("does not say there are no books when the library has not told us", () => {
    const { rerender } = render(<AccountScreen {...base} />);
    expect(screen.queryByText("No borrowed books.")).toBeNull();
    rerender(<AccountScreen {...base} loans={[]} />);
    expect(screen.getByText("No borrowed books.")).toBeDefined();
  });

  it("keeps the account on screen when checking again fails", () => {
    const onLogin = vi.fn();
    render(<AccountScreen {...base} error="Could not reach the library." onLogin={onLogin} />);
    expect(screen.getByRole("alert").textContent).toContain("Could not reach");
    fireEvent.click(screen.getByText("Check again"));
    expect(onLogin).toHaveBeenCalled();
  });

  it("reads charges, and treats VIT's one-cell row as an empty list", () => {
    const headers = ["Type", "Description", "Created", "Amount", "Amount outstanding"];
    render(
      <AccountPages
        pages={{
          charges: { tables: [{ headers, rows: [["Fine", "Late book", "15/06/2026", "120", "20"]] }] },
          checkouts: { tables: [{ headers: [], rows: [["You have never borrowed anything"]] }] },
        }}
      />,
    );
    expect(screen.getByText("Late book")).toBeDefined();
    expect(screen.getByText("Fine · 15 June 2026")).toBeDefined();
    expect(screen.getByText("₹20.00 to pay")).toBeDefined();
    expect(screen.getByText("No books borrowed before.")).toBeDefined();
  });

  it("writes dates in plain words", () => {
    expect(plainDate("2026-06-15")).toBe("15 June 2026");
    expect(plainDate("some day")).toBe("some day");
    const now = new Date(2026, 11, 25, 12, 0);
    expect(checkedWords(new Date(2026, 11, 24, 23, 0).getTime(), now)).toMatch(/^yesterday at 11:00/);
    expect(checkedWords(new Date(2026, 11, 20).getTime(), now)).toBe("on 20 December");
  });
});
