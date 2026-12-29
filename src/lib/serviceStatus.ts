import type { ServerView } from "./vtopHealth";

/**
 * The words on the status page. Kept apart from the page so that what it claims
 * can be tested: it once said "nothing can sync" while syncing worked.
 */
export type ServiceState = "checking" | "up" | "slow" | "down" | "unsure";

export interface Checks {
  online: boolean;
  /** Our server: signs in and syncs. */
  api: ServiceState;
  /** VTOP opened from this device. */
  vtopHere: boolean | null;
  /** VTOP as our server sees it, or null when it did not say. */
  vtopServer: ServerView | null;
  /** Mess menus, buses and class averages. */
  campus: ServiceState;
}

export interface Verdict {
  tone: "checking" | "good" | "warning" | "bad";
  title: string;
  detail: string;
}

/** Syncing runs on our server, so its answer about VTOP comes first. */
export function vtopState({ online, vtopHere, vtopServer }: Checks): ServiceState {
  if (!online) return "unsure";
  if (vtopServer) return vtopServer.up ? "up" : "down";
  if (vtopHere === null) return "checking";
  return vtopHere ? "up" : "unsure";
}

/** "4:31 PM", or with the day once it is not today. */
function when(time: Date, now: Date): string {
  const clock = time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (time.toDateString() === now.toDateString()) return clock;
  return `${clock} on ${time.toLocaleDateString([], { day: "numeric", month: "short" })}`;
}

export function verdict(checks: Checks, now = new Date()): Verdict {
  if (!checks.online) {
    return {
      tone: "bad",
      title: "You're offline",
      detail: "Your saved timetable, marks and attendance still open. Connect to the internet to sync.",
    };
  }
  const vtop = vtopState(checks);
  if (checks.api === "checking" || vtop === "checking" || checks.campus === "checking") {
    return { tone: "checking", title: "Checking…", detail: "This takes a few seconds." };
  }
  if (checks.api === "down") {
    return {
      tone: "bad",
      title: "AmazeCC can't sync right now",
      detail: "Our server isn't answering. Your saved data still opens, and there's nothing to fix on your side.",
    };
  }
  if (vtop === "down") {
    const last = checks.vtopServer?.lastAnswer;
    return {
      tone: "bad",
      title: "VTOP is down",
      detail: `${last ? `It last answered at ${when(last, now)}. ` : ""}This is VIT's website, so only they can fix it. Your saved data still opens.`,
    };
  }
  if (vtop === "unsure") {
    return {
      tone: "warning",
      title: "VTOP may be down",
      detail: "It didn't open from this device, and our server couldn't tell either. A sync may still work.",
    };
  }
  if (checks.campus === "down") {
    return {
      tone: "warning",
      title: "Some extras aren't loading",
      detail: "Mess menus, buses and class averages may be missing. Marks and attendance sync as usual.",
    };
  }
  if (checks.api === "slow") {
    return { tone: "warning", title: "Working, but slow", detail: "Syncing may take longer than usual." };
  }
  return { tone: "good", title: "Everything works", detail: "You can sign in and sync as usual." };
}
