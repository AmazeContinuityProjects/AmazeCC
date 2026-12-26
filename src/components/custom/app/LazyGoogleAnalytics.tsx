"use client";

import Script from "next/script";

/**
 * Google Analytics, loaded after the page is ready. Its script is the biggest
 * file on a first visit (about 180 KB), so it must not compete with the app.
 * Events sent before it arrives wait in `dataLayer` and are not lost.
 */
export default function LazyGoogleAnalytics({ gaId }: { gaId: string }) {
  return (
    <>
      <Script id="ga-init">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
      </Script>
      <Script id="ga-script" strategy="lazyOnload" src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
    </>
  );
}
