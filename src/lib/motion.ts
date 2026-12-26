/** Less motion: asked for by the device, or by Settings → Appearance (`MotionSync`). */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  if (document.documentElement.dataset.motion === "reduced") return true;
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}
