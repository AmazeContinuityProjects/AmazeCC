// The lazy stand-in, not "posthog-js": a static import put the whole library
// (115 KB gzip, the largest file) in the first download again. `init` is
// queued and runs when the library loads in idle time (lib/posthogClient.ts).
import posthog from "@/lib/posthogClient";
import { installCredentialVault } from "@/lib/credentialVault";

// Decrypt stored credentials as early as possible, before React hydrates.
// See src/lib/credentialVault.ts.
if (typeof window !== "undefined") {
  void installCredentialVault();
}

const posthogProjectToken =
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN || "phc_obkUKCrFiFpJGfqSbx9LsJzmZDNdzdHhvpSFDhxSwGUt";
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://shoot.amazecc.com";
const posthogUiHost = process.env.NEXT_PUBLIC_POSTHOG_UI_HOST || "https://us.posthog.com";

if (typeof window !== "undefined") {
  if (posthogProjectToken && posthogHost) {
    posthog.init(posthogProjectToken, {
      api_host: posthogHost,
      ui_host: posthogUiHost,
      defaults: "2026-05-30",
      persistence: "localStorage+cookie",
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      capture_exceptions: true,
      capture_performance: {
        web_vitals: true,
        web_vitals_attribution: true,
      },
      metrics: {
        serviceName: "amazecc-web",
        environment: process.env.NODE_ENV,
        network: true,
      },
      disable_session_recording: true,
      disable_scroll_properties: true,
      debug: false,
      logs: {
        serviceName: "amazecc-web",
        environment: process.env.NODE_ENV,
      },
    } as any);
  } else if (process.env.NODE_ENV !== "production") {
    console.warn(
      "[PostHog] NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN or NEXT_PUBLIC_POSTHOG_HOST is missing. Client analytics are inactive.",
    );
  }
}

/**
 * Next.js App Router navigation listener.
 * Captures route changes between top-level pages (/ffcs, /share, /terms, /privacy, /).
 */
export function onRouterTransitionStart(url: string, navigationType: "push" | "replace" | "traverse"): void {
  if (typeof window !== "undefined" && (posthog as unknown as { __loaded?: boolean }).__loaded) {
    posthog.capture("$pageview", {
      $current_url: url,
      navigation_type: navigationType,
    });
  }
}
