import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({ get_distinct_id: vi.fn(), get_property: vi.fn(), reset: vi.fn(), identify: vi.fn() }));
vi.mock("@/lib/posthogClient", () => ({
  default: ph,
  whenPostHogReady: (fn: () => void) => fn(),
}));
import {
  cleanAddress,
  forgetPostHogIdentity,
  forgetStudent,
  identifyStudent,
  saveAnalyticsCode,
  setGoogleAnalyticsAddress,
  stripAddressDetails,
  studentGroup,
} from "@/lib/posthogPrivacy";

describe("forgetPostHogIdentity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ph.get_property.mockReturnValue(undefined);
  });

  it.each(["24TST0001", "20626703"])("resets a device filed under %s", (id) => {
    ph.get_distinct_id.mockReturnValue(id);
    forgetPostHogIdentity();
    expect(ph.reset).toHaveBeenCalledTimes(1);
  });

  it("resets a random ID that still carries a name", () => {
    ph.get_distinct_id.mockReturnValue("0199-random");
    ph.get_property.mockImplementation((key: string) => (key === "name" ? "A Student" : undefined));
    forgetPostHogIdentity();
    expect(ph.reset).toHaveBeenCalledTimes(1);
  });

  it("leaves an anonymous device alone, so it keeps one ID", () => {
    ph.get_distinct_id.mockReturnValue("0199c1f2-7a3b-7c11-9d0e-1f2a3b4c5d6e");
    forgetPostHogIdentity();
    expect(ph.reset).not.toHaveBeenCalled();
  });
});

describe("stripAddressDetails", () => {
  it("removes shared timetables from page addresses", () => {
    const event = {
      event: "$pageview",
      properties: {
        $current_url: "https://amazecc.com/share/ffcs/?d=TIMETABLE",
        $referrer: "https://x.com/a?b=c#d",
        semester: "a?b",
      },
      $set_once: { $initial_current_url: "https://amazecc.com/share/ffcs/?d=TIMETABLE" },
    };
    const sent = stripAddressDetails(event);
    expect(JSON.stringify(sent)).not.toContain("TIMETABLE");
    expect(sent.properties.$current_url).toBe("https://amazecc.com/share/ffcs/");
    expect(sent.properties.$referrer).toBe("https://x.com/a");
    expect(sent.properties.semester).toBe("a?b");
  });

  it("passes dropped events through", () => expect(stripAddressDetails(null)).toBeNull());
});

describe("Google Analytics address", () => {
  it("keeps campaign tags and drops the rest", () => {
    expect(cleanAddress("https://amazecc.com/share/ffcs/?d=PLAN&utm_source=insta&x=1#top")).toBe(
      "https://amazecc.com/share/ffcs/?utm_source=insta",
    );
  });

  it("is queued the way gtag reads it", () => {
    const w = window as unknown as { dataLayer?: ArrayLike<unknown>[] };
    delete w.dataLayer;
    setGoogleAnalyticsAddress("/share/ffcs/?d=PLAN");
    const command = w.dataLayer![0];
    expect(Object.prototype.toString.call(command)).toBe("[object Arguments]");
    expect(command[0]).toBe("set");
    expect((command[1] as { page_location: string }).page_location).toMatch(/\/share\/ffcs\/$/);
  });
});

describe("student code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("files usage under the code from the server", () => {
    saveAnalyticsCode("0123456789abcdef");
    identifyStudent({ theme: "dark" });
    expect(ph.identify).toHaveBeenCalledWith("student_0123456789abcdef", { theme: "dark" });
    // Again on the next visit only when something changed.
    ph.get_distinct_id.mockReturnValue("student_0123456789abcdef");
    identifyStudent({ theme: "dark" });
    expect(ph.identify).toHaveBeenCalledTimes(1);
    identifyStudent({ theme: "light" });
    expect(ph.identify).toHaveBeenCalledTimes(2);
  });

  it("stays anonymous without one, and never accepts a registration number", () => {
    saveAnalyticsCode(undefined);
    saveAnalyticsCode("24TST0001");
    identifyStudent();
    expect(ph.identify).not.toHaveBeenCalled();
  });

  it("forgets the student on sign-out, but keeps a guest's random ID", () => {
    ph.get_distinct_id.mockReturnValue("0199-random");
    forgetStudent();
    expect(ph.reset).not.toHaveBeenCalled();
    ph.get_distinct_id.mockReturnValue("student_0123456789abcdef");
    forgetStudent();
    expect(ph.reset).toHaveBeenCalledTimes(1);
  });
});

describe("studentGroup", () => {
  it("keeps the year and branch, and nothing that names one student", () => {
    expect(studentGroup("24TST0001")).toEqual({ admission_year: 2024, branch: "TST" });
    expect(studentGroup("20626703")).toEqual({});
    expect(studentGroup("")).toEqual({});
  });
});

describe("lazy PostHog boundary", () => {
  it("does not statically import posthog-js from privacy startup code", () => {
    const source = readFileSync("src/lib/posthogPrivacy.ts", "utf8");
    expect(source).not.toMatch(/from\s+["']posthog-js["']/);
    expect(source).toContain('from "./posthogClient"');
  });
});
