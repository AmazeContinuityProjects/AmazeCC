import type { ApiDefinition } from "./types";

/**
 * amazecc-api-hono (https://backup.amazecc.com) - the Cloudflare Worker that is
 * the backup API host (api.amazecc.com is primary; see spec.json).
 *
 * Native shape - NOT compatible with the legacy host for a few operations:
 *   - VTOP scrapers:  POST /api/<op>          (1:1 with legacy)
 *   - services:       POST /api/services/<op> (curves, marks/tokens,
 *                                              enroll, faculty/scrape, faculty/schools)
 *                     (legacy serves those at /api/<op> with NO /services prefix)
 *   - first-party apps: /api/cabshare/*, /api/social/*, /api/profile/*
 *                     (Amaze ID / DPoP auth, shard names and envelopes changed)
 *   - admin:          /api/admin/*             (Amaze ID Bearer, section-gated)
 *   - health:         /api/health, /api/status
 *
 * NOTE: the Worker has no catch-all reverse proxy — anything it does not
 * mount returns 404, and the sync engine never fails over on 404. That is why
 * the plain AmazeCC-API host (`legacy`) is the primary mount: it serves the
 * complete /api/<op> instruction set. This mount stays the failover (and the
 * only option for Amaze ID / DPoP routes).
 */
export const honoDefinition: ApiDefinition = {
  id: "hono",
  title: "AmazeCC (Cloudflare Workers)",
  baseUrl: (process.env.NEXT_PUBLIC_HONO_API_URL || "https://backup.amazecc.com").replace(/\/+$/, ""),
  auth: ["vtop", "eventhub", "amazeId", "none"],
  routeFor(op) {
    if (op === "status" || op === "health") return { method: "GET", path: `/api/${op}`, auth: "none" };
    // Services live under /api/services/* on hono (legacy has them at /api/<op>).
    if (op === "faculty/schools") return { method: "GET", path: "/api/services/faculty/schools" };
    const services = new Set(["curves", "marks/tokens", "enroll", "faculty/scrape"]);
    if (services.has(op)) return { method: "POST", path: `/api/services/${op}` };
    // Public batch cohort stats: Hono exposes them at services/curves.
    if (op === "marks/stats") return { method: "POST", path: "/api/services/curves", auth: "none" };

    // Events and public buses/fresher-resources live on legacy/cache, not on Hono.
    if (op === "buses" || op === "fresher-resources" || op === "events" || op.startsWith("events/")) {
      return null;
    }

    // New first-party routes are mounted directly under /api/* and carry the
    // DPoP/AmazeID auth contract rather than the older VTOP credential flow.
    const amazeIdRoutes = new Set([
      "cabshare/auth",
      "cabshare/trips",
      "cabshare/trips/me",
      "cabshare/hubs",
      "cabshare/match",
      "cabshare/waitlist",
      "cabshare/stats",
      "cabshare/ratings",
      "cabshare/notifications",
      "cabshare/blocks",
      "social/identity/sync",
      "social/people",
      "social/timetable",
      "social/pair/claim",
      "social/grant/revoke",
      "social/grant/visibility",
      "social/semester",
      "social/ffcs-match",
      "profile/phone",
    ]);
    if (amazeIdRoutes.has(op) || op.startsWith("cabshare/") || op.startsWith("profile/") || op.startsWith("social/")) {
      return { method: "POST", path: `/api/${op}`, auth: "amazeId" };
    }

    // Every remote scraper is also aliased at /api/<op> and behaves like legacy.
    return { method: "POST", path: `/api/${op}` };
  },
};
