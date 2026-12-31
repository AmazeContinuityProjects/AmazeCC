import { describe, expect, it } from "vitest";
import products from "@/data/products.json";
import { getModuleRegistry } from "@/lib/navigation/registry";

describe("About us", () => {
  it("is in the menu on its own", () => {
    const account = getModuleRegistry().filter((entry) => entry.group === "Account");
    const about = account.find((entry) => entry.id === "about");
    expect(about?.label).toBe("About us");
    expect(about?.surfaces.sidebar).toBe(true);
    expect(about?.surfaces.sidebarGroup).toBe("account");
  });

  it("lists products that each open a real address", () => {
    for (const { name, desc, link } of products) {
      expect(name && desc).toBeTruthy();
      expect(new URL(link).protocol).toBe("https:");
    }
  });
});
