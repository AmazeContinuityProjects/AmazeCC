import { describe, expect, it } from "vitest";
import { courseDisplayName } from "../components/custom/mobile/courseDisplayName";

describe("Home course names", () => {
  it("shortens familiar phrases without cutting unrelated names", () => {
    expect(courseDisplayName("Fundamentals of Artificial Intelligence and Machine Learning")).toBe(
      "Fundamentals of AI & ML",
    );
    expect(courseDisplayName("Discrete Mathematics and Linear Algebra")).toBe("Discrete Math & Linear Algebra");
    expect(courseDisplayName("Embedded Systems Architecture")).toBe("Embedded Systems Arch.");
    expect(courseDisplayName("Computer Networks Lab")).toBe("Computer Networks Lab");
  });
});
