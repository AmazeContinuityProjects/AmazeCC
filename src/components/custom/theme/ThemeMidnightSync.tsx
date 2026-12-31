"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

export default function ThemeMidnightSync() {
  const { theme } = useTheme();

  useEffect(() => {
    document.documentElement.classList.toggle("night", theme === "midnight");
  }, [theme]);

  return null;
}
