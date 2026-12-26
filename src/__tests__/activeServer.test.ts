import { expect, it } from "vitest";
import { getActiveApiUrl } from "@/lib/fetch-utils";

it("names the API in use, never the public cache", () => {
  localStorage.clear();
  expect(getActiveApiUrl()).toBe("https://api.amazecc.com");
});
