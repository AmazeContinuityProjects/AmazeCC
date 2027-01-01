import * as React from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@amazecontinuityprojects/amazeui";
import { GoogleAnalytics } from "@next/third-parties/google";
import IconUpdater from "../components/custom/IconUpdater";
import UiSizeSync from "../components/custom/theme/UiSizeSync";
import ThemeMidnightSync from "../components/custom/theme/ThemeMidnightSync";
import ServiceWorkerRegistrar from "../components/custom/ServiceWorkerRegistrar";
import BackgroundPrefetch from "../components/custom/BackgroundPrefetch";
import type { Viewport, Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono, DM_Sans, Bricolage_Grotesque, Caveat } from "next/font/google";
import "./globals.css";
import { buildContentSecurityPolicy } from "@/lib/csp";

const geist = Geist({ weight: "variable", subsets: ["latin"], display: "swap", variable: "--font-geist" });
const geistMono = Geist_Mono({
  weight: "variable",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-mono",
});
const dmSans = DM_Sans({
  weight: "variable",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
});
// Page titles / display face for the Friendly Brutalist (neobrutalism)
// design system; wired to `--font-title` in brand.css via the
// `--font-bricolage` variable exposed on <html>.
const bricolage = Bricolage_Grotesque({
  weight: ["600", "800"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bricolage",
});
// Handwritten accent for tips, notes and stickers in the neobrutalism
// design system (`font-hand` in brand.css). Not preloaded: a small
// accent, swapped in when it arrives.
const caveat = Caveat({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-caveat",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
  width: "device-width",
  // The whole UI renders at 85% on mobile — phones show ~17% more of the app
  // per screen, which is the density we want. This is a starting zoom level,
  // not a lock: pinch (and browser zoom) still work from here, so WCAG 1.4.4
  // is unaffected. Desktop browsers ignore the viewport meta tag entirely, so
  // large screens stay at 100%.
  //
  // Doing it at the viewport level (rather than `zoom: 0.85` on body) keeps a
  // single coordinate space: fixed overlays, `100dvh` sheets, `env(safe-area-*)
  // and every `window.innerWidth` / rect measurement keep agreeing with each
  // other, because the browser simply renders those CSS pixels smaller instead
  // of scaling a subtree. A component-level `zoom: 0.85` was tried before and
  // reverted (see FFCSGuidedSelector's guided hero) for overzoom/snapping bugs.
  //
  // Breakpoint drift is inherent to this (it is what browser zoom-out does
  // too): media queries and `window.innerWidth` both measure the widened
  // layout viewport, so in DEVICE px the buckets now flip at
  //   sm 544 (was 640) · md 653 (was 768) · lg 870 (was 1024) · xl 1088.
  // Portrait phones (360-430 CSS px → 424-506 layout px) stay in the same
  // bucket as before: identical structure, 15% smaller. The band that moves
  // is small tablets (544-767 device px) and landscape phones (≥870). CSS
  // queries and JS width checks read the same number, so they shift together
  // and can never disagree — do NOT compensate by shifting breakpoints
  // manually: desktop ignores this meta tag entirely, and Tailwind bakes
  // media queries at build time, so "fixing" it would break desktop instead.
  initialScale: 0.85,
  // Pinching/zooming is left enabled on purpose: locking it (maximumScale 1 /
  // userScalable false) fails WCAG 1.4.4 and iOS ignores the lock anyway —
  // it only ever disabled zoom for Android users.
  // Without this every env(safe-area-inset-*) in the app resolves to 0px on
  // iOS, so the bottom nav, sheets and docked bars can sit under the home
  // indicator and the notch.
  viewportFit: "cover",
};

const APP_NAME = "AmazeCC";
const APP_DESCRIPTION =
  "Elevate your university life with seamless timetable syncing, attendance tracking, and smart grade calculations.";

export const metadata: Metadata = {
  applicationName: APP_NAME,
  title: {
    default: APP_NAME,
    template: "%s - AmazeCC App",
  },
  description: APP_DESCRIPTION,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon/favicon.ico" },
      { url: "/favicon/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon/favicon.ico",
    apple: "/favicon/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-design-system="neobrutalism"
      suppressHydrationWarning
      className={`${geist.className} ${geistMono.className} ${dmSans.className} ${bricolage.variable} ${caveat.variable}`}
    >
      <head>
        {/* Production only: Next.js dev mode needs eval for fast refresh. See lib/csp.ts. */}
        {process.env.NODE_ENV === "production" && (
          <meta httpEquiv="Content-Security-Policy" content={buildContentSecurityPolicy()} />
        )}
        <Script
          id="amaze-session-early-detect"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=localStorage.getItem("IDs"),u=localStorage.getItem("username"),m=localStorage.getItem("demoMode");var s=false;if(d){try{var p=JSON.parse(d);if(p&&p.VtopUsername&&p.VtopPassword)s=true;}catch(e){}}if(!s&&u&&localStorage.getItem("password"))s=true;if(!s&&localStorage.getItem("cred_vault_session")==="1")s=true;if(!s&&m==="true")s=true;if(s){document.documentElement.classList.add("has-stored-session");}}catch(e){}})();`,
          }}
        />
        <Script
          id="amaze-ui-size-early"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var st=JSON.parse(localStorage.getItem("settings")||"{}");if(st&&(st.uiSize==="compact"||st.uiSize==="large"))document.documentElement.setAttribute("data-ui-size",st.uiSize);}catch(e){}})();`,
          }}
        />
        <Script
          id="amaze-design-system-early"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=/^[a-z0-9][a-z0-9_-]*$/i;var ds=localStorage.getItem("designSystem");if(!(typeof ds==="string"&&p.test(ds))){var raw=localStorage.getItem("uiEngine.config.v1");if(raw){var cfg=JSON.parse(raw);var configured=cfg&&cfg.version===1&&cfg.global&&cfg.global.designSystem;if(typeof configured==="string"&&p.test(configured))ds=configured;}}if(typeof ds==="string"&&p.test(ds))document.documentElement.dataset.designSystem=ds;}catch(e){}})();`,
          }}
        />
        <Script
          id="amaze-font-preset-early"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var v=localStorage.getItem("designSystem.fontPreset");if(v==="geist"||v==="system")document.documentElement.dataset.fontPreset=v;}catch(e){}})();`,
          }}
        />
        <Script
          id="amaze-theme-midnight-early"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t==="midnight")document.documentElement.classList.add("night");else document.documentElement.classList.remove("night");}catch(e){}})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning className="antialiased font-sans">
        {/* WCAG 2.4.1 Bypass Blocks: first focusable element, hidden until focused. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-text-heading focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
        >
          Skip to content
        </a>
        <IconUpdater />
        <UiSizeSync />
        <ServiceWorkerRegistrar />
        <BackgroundPrefetch />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
          themes={["light", "dark", "midnight"]}
          value={{ light: "light", dark: "dark", midnight: "dark" }}
        >
          <ThemeMidnightSync />
          <MotionConfig reducedMotion="user">
            <div id="main-content" tabIndex={-1} className="focus:outline-none">
              {children}
            </div>
          </MotionConfig>
        </ThemeProvider>
      </body>
      <GoogleAnalytics gaId="G-HGB7VDJKX0" />
    </html>
  );
}
