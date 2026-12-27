import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: any) => <>{children}</>,
  m: {
    div: ({
      children,
      whileTap,
      whileHover,
      initial,
      animate,
      exit,
      transition,
      layout,
      layoutId,
      variants,
      ...props
    }: any) => <div {...props}>{children}</div>,
  },
}));

vi.mock("@/lib/sync-engine", () => ({
  clearEventHubSession: vi.fn(),
  eventHubRequest: vi.fn(),
  loginToEventHub: vi.fn(),
}));

vi.mock("@/lib/sync-engine/single-sync", () => ({
  runPageSync: vi.fn(),
}));

vi.mock("@/components/custom/events/EventHubSubpage", () => ({
  default: () => <div data-testid="event-detail-subpage">Event Detail</div>,
}));

import EventHubTab from "@/components/custom/events/EventHubTab";

function ensureLocalStorage() {
  if (typeof localStorage !== "undefined" && typeof localStorage.clear === "function") return;
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
}

const demoIDs = { VtopUsername: "demo", VtopPassword: "demo" };

describe("EventHubTab event-detail gating (real component)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens detail subpage when eventDetailEnabled is true (default)", async () => {
    render(<EventHubTab IDs={demoIDs} registeredEvents={[]} setRegisteredEvents={vi.fn()} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(screen.getByText("DevSprint '26 Hackathon")).toBeTruthy();
    expect(screen.queryByTestId("event-detail-subpage")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText("DevSprint '26 Hackathon"));
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(screen.getByTestId("event-detail-subpage")).toBeTruthy();
  });

  it("does not open detail subpage when eventDetailEnabled is false", async () => {
    render(
      <EventHubTab IDs={demoIDs} registeredEvents={[]} setRegisteredEvents={vi.fn()} eventDetailEnabled={false} />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(screen.getByText("DevSprint '26 Hackathon")).toBeTruthy();
    expect(screen.queryByTestId("event-detail-subpage")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText("DevSprint '26 Hackathon"));
      await vi.advanceTimersByTimeAsync(200);
    });

    // Detail must remain closed/ungated
    expect(screen.queryByTestId("event-detail-subpage")).toBeNull();
    // List should still be visible (we did not navigate away)
    expect(screen.getByText("DevSprint '26 Hackathon")).toBeTruthy();
  });
});
