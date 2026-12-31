import { isAmazeIdOperation } from "./amaze-id";
import type { ApiDefinition } from "./types";

/**
 * api.amazecc.com - the traditional Next.js API. Kept as the first fallback
 * and as the reference for shape parity with the Worker.
 *
 * Same operations as hono but with the legacy route shape (no /services
 * prefix for marks/enroll/faculty - all flat /api/<op>).
 */
export const legacyDefinition: ApiDefinition = {
  id: "legacy",
  title: "AmazeCC (traditional API)",
  // Static default: the registry overrides this with the mount's baseUrl
  // from spec.json / NEXT_PUBLIC_API_MOUNTS, so a deployment-specific host
  // is configured there, not via NEXT_PUBLIC_API_URL here.
  baseUrl: "https://api.amazecc.com",
  auth: ["vtop", "eventhub", "amazeId", "none"],
  routeFor(op) {
    if (op === "status" || op === "health") return { method: "GET", path: `/api/${op}`, auth: "none" };
    // Hono-only services: legacy has no /api/enroll (it lives at
    // /api/services/enroll on the Worker) and no curves route at all.
    if (op === "curves" || op === "enroll") return null;
    if (op === "faculty/schools") return { method: "GET", path: "/api/faculty/schools" };
    // Cohort stats are public on this host too (no VTOP credentials needed).
    if (op === "marks/stats") return { method: "POST", path: "/api/marks/stats", auth: "none" };
    if (isAmazeIdOperation(op)) return { path: `/api/${op}`, auth: "amazeId" };
    return { path: `/api/${op}` };
  },
};
