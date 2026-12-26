"use client";

import "./globals.css";
import { useEffect } from "react";
import ErrorDiagnosticCard from "@/components/custom/ErrorDiagnosticCard";
import { isChunkLoadError, recoverFromChunkLoad } from "@/lib/chunkRecovery";

type ErrorWithDigest = Error & { digest?: string };

export default function GlobalError({ error, reset }: { error: ErrorWithDigest; reset: () => void }) {
  useEffect(() => {
    // PostHog stays out of the initial bundle. Error capture itself must never
    // depend on the telemetry chunk loading, so failures are swallowed here.
    void import("posthog-js")
      .then(({ default: posthog }) => {
        try {
          posthog.captureException(error);
        } catch {
          // Telemetry is best-effort on an error page.
        }
      })
      .catch(() => {
        // No PostHog (offline / blocked / chunk failure) — console.error below
        // still records the error for diagnosis.
      });
    console.error("[AmazeCC global app error]", error);
    if (!isChunkLoadError(error)) return;

    // Throttle: a burst of chunk failures must not produce a reload storm.
    const lastReload = sessionStorage.getItem("last_chunk_load_reload");
    const now = Date.now();
    if (lastReload && now - Number(lastReload) < 10000) return;
    sessionStorage.setItem("last_chunk_load_reload", now.toString());

    console.warn("ChunkLoadError detected. Purging the stale bundle and reloading…");
    void recoverFromChunkLoad();
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-background font-sans text-text-primary antialiased">
        <ErrorDiagnosticCard
          title="AmazeCC couldn't start"
          description="The app failed to load. Your data is safe on this device. Reload, and if it keeps happening, send us a report."
          error={error}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
