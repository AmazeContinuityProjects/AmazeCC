"use client";

import { useEffect, useState } from "react";

/**
 * Reactive CSS media query.
 *
 * Always `false` during the prerender and the first client render (the server
 * has no viewport), then the real answer from the effect on: render branches
 * that depend on it must treat `false` as the desktop/default shape rather
 * than flashing a mobile-only surface.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}
