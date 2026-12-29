import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { isDarkTheme, isMidnightTheme, themeDisplayLabel } from "@/lib/theme";

const layout = fs.readFileSync(path.resolve(process.cwd(), "src/app/layout.tsx"), "utf8");

describe("theme helpers", () => {
  it("identifies dark and midnight", () => {
    expect(isDarkTheme("dark")).toBe(true);
    expect(isDarkTheme("midnight")).toBe(true);
    expect(isDarkTheme("light")).toBe(false);
    expect(isMidnightTheme("midnight")).toBe(true);
  });

  it("formats display labels", () => {
    expect(themeDisplayLabel("midnight", "dark")).toBe("Midnight");
    expect(themeDisplayLabel("dark", "dark")).toBe("Dark");
    expect(themeDisplayLabel("light", "light")).toBe("Light");
    expect(themeDisplayLabel("system", "dark")).toBe("System");
  });
});

describe("layout midnight wiring", () => {
  it("maps midnight theme and includes early sync hook", () => {
    expect(layout).toContain('id="amaze-theme-midnight-early"');
    expect(layout).toContain('themes={["light", "dark", "midnight"]}');
    expect(layout).toContain('midnight: "dark"');
    expect(layout).toContain("<ThemeMidnightSync />");
  });

  it("early script toggles night class only for midnight", () => {
    const script = layout.match(/id="amaze-theme-midnight-early"[\s\S]*?__html: `([\s\S]*?)`,\s*}}/)?.[1];
    expect(script).toBeTruthy();
    const classSet = new Set<string>();
    const document = {
      documentElement: {
        classList: { add: (v: string) => classSet.add(v), remove: (v: string) => classSet.delete(v) },
      },
    };
    runInNewContext(script as string, { localStorage: { getItem: () => "midnight" }, document });
    expect(classSet.has("night")).toBe(true);
    classSet.clear();
    runInNewContext(script as string, { localStorage: { getItem: () => "dark" }, document });
    expect(classSet.has("night")).toBe(false);
  });
});
