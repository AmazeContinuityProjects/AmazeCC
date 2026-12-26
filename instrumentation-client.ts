// The lazy stand-in, not "posthog-js": a static import put the whole library
// (115 KB gzip, the largest file) in the first download again. `init` is
// queued and runs when the library loads in idle time (lib/posthogClient.ts).
import posthog from "@/lib/posthogClient";
import { installCredentialVault } from "@/lib/credentialVault";
import { prepareEvent, routePageView } from "@/lib/posthogEvents";
import { forgetPostHogIdentity, setGoogleAnalyticsAddress } from "@/lib/posthogPrivacy";

// Decrypt stored credentials as early as possible, before React hydrates.
// See src/lib/credentialVault.ts.
if (typeof window !== "undefined") {
  void installCredentialVault();
  // Before the Google Analytics script loads, so its first page view is clean too.
  setGoogleAnalyticsAddress(window.location.href);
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
      // Pages report themselves, by name and once each (lib/posthogEvents.ts).
      capture_pageview: false,
      capture_pageleave: true,
      // On for repeated angry taps only: prepareEvent drops the ordinary ones.
      autocapture: true,
      // Never the text on screen, which can be names or marks.
      mask_all_text: true,
      mask_all_element_attributes: true,
      before_send: prepareEvent,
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
    forgetPostHogIdentity();
    countRoute(window.location.href);
  } else if (process.env.NODE_ENV !== "production") {
    console.warn(
      "[PostHog] NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN or NEXT_PUBLIC_POSTHOG_HOST is missing. Client analytics are inactive.",
    );
  }
}

/**
 * Next.js App Router navigation listener: clean addresses for Google, and a
 * page view for the pages that do not count themselves.
 */
export function onRouterTransitionStart(url: string): void {
  if (typeof window === "undefined") return;
  setGoogleAnalyticsAddress(url);
  countRoute(url);
}

function countRoute(url: string): void {
  const page = routePageView(url);
  if (page) posthog.capture("$pageview", page);
}
