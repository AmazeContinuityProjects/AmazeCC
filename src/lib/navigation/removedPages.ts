/**
 * Pages taken out of the app (owner, 2026-12-28). A saved screen, the browser's
 * Back button or an old reminder can still name one, so say where each goes now.
 */
const REMOVED_TABS = new Set([
  "payments",
  "libraries",
  "events",
  "friend-finder",
  "paper-scanner",
  "student-report",
  "more",
  "cabshare",
]);
const REMOVED_TOOLS = new Set(["qbank", "tasks", "social", "cabshare"]);
const REMOVED_HOSTEL = new Set(["overview", "leave", "counselling", "payment"]);

export const isRemovedTab = (tab: string) => REMOVED_TABS.has(tab);
export const isRemovedTool = (subTab: string) => REMOVED_TOOLS.has(subTab);
export const isRemovedHostelPage = (subTab: string) => REMOVED_HOSTEL.has(subTab);
