"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/** Page colour per theme, for the browser and installed-app status bar. */
const STATUS_BAR = { light: "#F7F1E6", dark: "#000000" };

/**
 * layout.tsx's theme-color tags follow the phone's setting; the status bar
 * should follow the theme picked in the app. Both tags get the same colour, so
 * whichever media query matches shows the right one.
 */
export default function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const color = STATUS_BAR[resolvedTheme === "light" ? "light" : "dark"];
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((tag) => {
      tag.content = color;
    });
  }, [resolvedTheme]);
  return null;
}
