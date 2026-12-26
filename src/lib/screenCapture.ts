/**
 * A screenshot of what the student is looking at, for bug reports.
 *
 * Captures the visible viewport of the page (not the whole scroll height),
 * leaving out anything marked `data-capture-skip` (the report sheet itself).
 * `html-to-image` is loaded on demand: most sessions never report a bug.
 */
export async function captureViewport(): Promise<Blob | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  try {
    const { toBlob } = await import("html-to-image");
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bg = getComputedStyle(document.body).backgroundColor || "#001e1d";
    const blob = await toBlob(document.body, {
      width,
      height,
      backgroundColor: bg,
      pixelRatio: Math.min(2, window.devicePixelRatio || 1),
      cacheBust: true,
      // Move the page so the capture starts where the student has scrolled to.
      style: { transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)` },
      filter: (node) => !(node instanceof HTMLElement && node.dataset.captureSkip !== undefined),
    });
    return blob ?? null;
  } catch {
    return null;
  }
}

/** Plain-text details that travel with a shared report. */
export function reportDetails(input: { message: string; screen: string; build: string; theme?: string }): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const device = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad/i.test(ua)
      ? "iOS"
      : /Mac/i.test(ua)
        ? "Mac"
        : /Windows/i.test(ua)
          ? "Windows"
          : "Other";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const size = typeof window !== "undefined" ? `${window.innerWidth}×${window.innerHeight}` : "";
  return [
    `AmazeCC report: ${input.message.trim() || "(no note)"}`,
    `Screen: ${input.screen}`,
    `Build: ${input.build}`,
    `Device: ${device} · ${browser} · ${size}${input.theme ? ` · ${input.theme}` : ""}`,
  ].join("\n");
}

/**
 * Hand the screenshot and details to the phone's share sheet (WhatsApp and
 * so on). Where files cannot be shared (most desktops), the image downloads
 * and the details go to the clipboard. Returns how it was delivered.
 */
export async function shareReport(blob: Blob | null, text: string): Promise<"shared" | "saved" | "cancelled"> {
  const file = blob ? new File([blob], `amazecc-report-${Date.now()}.png`, { type: blob.type || "image/png" }) : null;
  const nav = typeof navigator !== "undefined" ? navigator : null;
  if (nav?.share) {
    const data: ShareData = file ? { files: [file], text } : { text };
    const can = !file || (typeof nav.canShare === "function" && nav.canShare({ files: [file] }));
    if (can) {
      try {
        await nav.share(data);
        return "shared";
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return "cancelled";
      }
    }
  }
  if (file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  try {
    await nav?.clipboard?.writeText(text);
  } catch {
    /* clipboard blocked: the image still downloaded */
  }
  return "saved";
}
