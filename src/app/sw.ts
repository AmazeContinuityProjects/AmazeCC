import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { decryptReminder, readReminderKey } from "@/lib/reminderCrypto";
import { Serwist, CacheFirst, NetworkFirst, StaleWhileRevalidate, ExpirationPlugin } from "serwist";
import { defaultCache, PAGES_CACHE_NAME } from "@serwist/next/worker";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

self.addEventListener("activate", () => self.clients.claim());

/*
 * Fetch the front page anew before taking over. The browser can still hold the
 * one from the previous version (or, after "Try the new look", from the other
 * look) and would answer the next load with it without asking the server.
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const home = self.registration.scope;
      const res = await fetch(home, { cache: "reload", signal: AbortSignal.timeout(10_000) });
      if (res.ok) await (await caches.open(PAGES_CACHE_NAME.html)).put(home, res);
    })().catch(() => {
      /* offline or slow: the saved page stays */
    }),
  );
});

/*
 * Large hero artwork is excluded from precache on purpose. It is pure
 * decoration for surfaces that are online anyway, and each multi-MB image
 * would otherwise dominate the install payload on phones — the SW precache
 * is what a first visit to an installed app pays for. The files still load
 * over the network on demand (the runtime cache handles them), and the
 * offline fallback page does not reference them.
 *
 * Every other static image and data file is excluded for the same reason:
 * together they were ~10MB of the ~17.7MB manifest (poster art, favicon set,
 * laundry/mess/roster JSON, FFCS CSVs) and none is part of the offline shell.
 * They are fetched on demand and kept by the runtime caches once used
 * (`static-image-assets`, `static-data-assets` — see the rules below).
 * Lazy JS chunks can't be filtered by name here; the build-time script
 * `scripts/prune-sw-precache.js` drops the ones no eagerly served HTML
 * references from the inlined manifest in `out/sw.js`.
 */
const precacheEntries = (self.__SW_MANIFEST ?? []).filter((entry) => {
  const url = typeof entry === "string" ? entry : (entry as PrecacheEntry).url;
  if (!url) return false;
  // Private sign-in's encryption code: only downloaded by students who use it.
  if (url.includes("/private-signin/")) return false;
  if (url.includes("campus-twilight") || url.includes("hero-artwork")) return false;
  return !/\.(?:png|jpe?g|gif|webp|avif|ico|svg|json|csv|md|txt|pem|webmanifest)(?:\?|$)/i.test(url);
});

/*
 * Runtime caching, persistence-first.
 *
 * `@serwist/next`'s `defaultCache` ages every shell-critical cache out after
 * 24 hours (`pages`, `next-static-js-assets`, `static-js-assets`,
 * `static-style-assets`), which on a phone — iOS Safari in particular —
 * means the app silently degrades to the offline fallback after a day of
 * not opening it. The rules below run *before* `defaultCache` (first match
 * wins) and give the app shell a 30-day, `last-used` lifespan: pages the user
 * actually opens offline stay cached, while anything genuinely abandoned ages
 * out. Dynamic data (`apis`, `next-data`, RSC) keeps the short TTLs — those
 * are meant to be refreshed, not preserved.
 */
const PERSISTENT_AGE = 30 * 24 * 60 * 60; // 30 days

const persistentCache: typeof defaultCache = [
  {
    // Same-origin HTML documents: the app shell. NetworkFirst keeps it fresh
    // online and falls back to the cache when the network is gone.
    // Requests for a page carry no Content-Type (that is a response header), so
    // match on what the browser is loading instead.
    matcher: ({ request, url, sameOrigin }) =>
      request.mode === "navigate" && sameOrigin && !url.pathname.startsWith("/api/"),
    handler: new NetworkFirst({
      cacheName: PAGES_CACHE_NAME.html,
      // On a weak signal, open the saved copy instead of a blank screen.
      networkTimeoutSeconds: 5,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 64,
          maxAgeSeconds: PERSISTENT_AGE,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /\/_next\/static.+\.js$/i,
    handler: new CacheFirst({
      cacheName: "next-static-js-assets",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 64,
          maxAgeSeconds: PERSISTENT_AGE,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /\.(?:js)$/i,
    handler: new StaleWhileRevalidate({
      cacheName: "static-js-assets",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 48,
          maxAgeSeconds: PERSISTENT_AGE,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /\.(?:css|less)$/i,
    handler: new StaleWhileRevalidate({
      cacheName: "static-style-assets",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 32,
          maxAgeSeconds: PERSISTENT_AGE,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  // Everything else — fonts, images, APIs, RSC, cross-origin — keeps the
  // Next.js defaults.
  ...defaultCache,
];

const serwist = new Serwist({
  precacheEntries,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    concurrency: 10,
    ignoreURLParametersMatching: [],
  },
  // Activate immediately on install: a waiting SW leaves the old cache in
  // charge for every open tab, which on iOS means stale app data after a
  // redeploy until every tab is closed.
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  disableDevLogs: true,
  runtimeCaching: persistentCache,
  fallbacks: {
    entries: [
      {
        url: "/~offline/",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

/**
 * Share target (manifest.json): shared photos go to the paper scanner; text
 * and links go to the /share page as before. Registered before Serwist so it
 * answers the POST first. Photos wait in a small cache that the scanner
 * reads and clears (PaperScannerPage, `?shared=`).
 */
const SHARE_CACHE = "amazecc-shared-images";
self.addEventListener("fetch", (event: FetchEvent) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || !url.pathname.replace(/\/+$/, "").endsWith("/share")) return;
  event.respondWith(
    (async () => {
      const base = new URL(self.registration.scope);
      try {
        // Typed loosely: the RN FormData typings in this project shadow the DOM ones.
        const form = (await event.request.formData()) as unknown as {
          get(k: string): unknown;
          getAll(k: string): unknown[];
        };
        const images = (form.getAll("images") as unknown as Blob[]).filter((f) => f instanceof Blob && f.size > 0);
        if (images.length) {
          const cache = await caches.open(SHARE_CACHE);
          await Promise.all(
            images.map((file, i) =>
              cache.put(
                new URL(`__shared/${i}`, base).toString(),
                new Response(file, { headers: { "content-type": file.type || "image/jpeg" } }),
              ),
            ),
          );
          return Response.redirect(new URL(`./?tab=paper-scanner&shared=${images.length}`, base).toString(), 303);
        }
        const q = new URLSearchParams();
        for (const k of ["title", "text", "url"]) {
          const v = form.get(k);
          if (typeof v === "string" && v) q.set(k, v);
        }
        return Response.redirect(new URL(`./share/?${q.toString()}`, base).toString(), 303);
      } catch {
        return Response.redirect(new URL("./share/", base).toString(), 303);
      }
    })(),
  );
});

serwist.addEventListeners();

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

self.addEventListener("push", function (event: any) {
  if (event.data) {
    try {
      const data = event.data.json();
      // Encrypted reminder (lib/reminders.ts): only this device's key can
      // read it.
      if (data?.type === "amazecc-enc" && typeof data.c === "string") {
        event.waitUntil(
          (async () => {
            // Without a readable reminder, still say something: browsers cut
            // off sites that receive pushes and show nothing.
            const key = await readReminderKey();
            const r = await (key ? decryptReminder(key, data.c) : Promise.reject()).catch(() => ({
              title: "Open AmazeCC to set your reminders again",
              body: "This device can no longer read the ones it had.",
              url: "/",
              tag: "renew",
              silent: false,
            }));
            await self.registration.showNotification(r.title, {
              body: r.body,
              icon: `${basePath}/brand/icon-primary-512.png`,
              badge: `${basePath}/brand/maskable-192.png`,
              tag: r.tag,
              silent: r.silent === true,
              data: { url: `${basePath}${r.url}`, dateOfArrival: Date.now() },
            } as NotificationOptions);
          })().catch((e) => console.error("Reminder decrypt failed:", e)),
        );
        return;
      }
      const options = {
        body: data.body,
        icon: data.icon || `${basePath}/logo.png`,
        badge: `${basePath}/logo.png`,
        vibrate: data.vibrate || [100, 50, 100],
        tag: data.tag || "amazecc-push",
        data: {
          url: data.url || basePath || "/",
          dateOfArrival: Date.now(),
        },
      };
      event.waitUntil(self.registration.showNotification(data.title, options));
    } catch (e) {
      console.error("Error parsing push payload:", e);
    }
  }
});

self.addEventListener("notificationclick", function (event: any) {
  event.notification.close();
  const rawUrl = event.notification.data?.url || basePath || "/";
  const urlToOpen = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    (self as any).clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clientList: any[]) => {
      for (const client of clientList) {
        if ("focus" in client) {
          try {
            if ("navigate" in client && client.url !== urlToOpen) {
              await client.navigate(urlToOpen);
            }
          } catch (e) {}
          return client.focus();
        }
      }
      if ((self as any).clients && (self as any).clients.openWindow) {
        return (self as any).clients.openWindow(urlToOpen);
      }
    }),
  );
});
