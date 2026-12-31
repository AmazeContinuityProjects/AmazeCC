/**
 * Signing in to VIT's sites from the browser, for Private sign-in.
 *
 * Each function mirrors a route in amazecc-api and gives back the same shape,
 * so callers handle the result the same way however the student signed in.
 */
import { solveCaptcha } from "./captcha";
import { SealedVisit } from "./sealed";

export { PrivateSignInError } from "./guard";
export { isPrivateSignIn, setPrivateSignIn, subscribePrivateSignIn } from "./preference";
export { loadEngine } from "./sealed";

const CAPTCHA_PAGES = 12;
const CAPTCHA_TRIES = 3;

/** Settings that travel with cookies the server collected; they aren't cookies. */
const COOKIE_SETTINGS = /^(path|domain|expires|max-age|samesite)$/i;

/** Scripts in a parsed page never run. Its `<base>` is dropped because our security policy objects to it. */
const parse = (html: string) => new DOMParser().parseFromString(html.replace(/<base\b[^>]*>/gi, ""), "text/html");
const input = (doc: Document, selector: string) => doc.querySelector<HTMLInputElement>(selector)?.value ?? "";
const words = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

export interface VtopSignIn {
  success: boolean;
  message?: string;
  cookies?: string;
  csrf?: string;
  authorizedID?: string;
}

/** `POST /api/login`, without the server seeing the password. */
export async function signInToVtop(username: string, password: string): Promise<VtopSignIn> {
  const visit = await SealedVisit.open("vtopcc.vit.ac.in");
  try {
    const setup = parse((await visit.go("/vtop/prelogin/setup")).text);
    const csrf = input(setup, "#stdForm input[name=_csrf]");
    if (!csrf) return { success: false, message: "VTOP is down or not answering properly right now." };
    let page = await visit.go("/vtop/prelogin/setup", { _csrf: csrf, flag: "VTOP" });

    for (let attempt = 1; ; attempt++) {
      // VTOP sometimes shows Google's captcha instead; asking again brings the text one.
      const picture = (html: string) => parse(html).querySelector("#captchaBlock img")?.getAttribute("src");
      let image = picture(page.text);
      for (let i = 0; !image?.startsWith("data:image") && i < CAPTCHA_PAGES; i++) {
        page = await visit.go("/vtop/login");
        image = picture(page.text);
      }
      if (!image?.startsWith("data:image")) {
        return { success: false, message: "VTOP didn't show a captcha we can read. Please try again." };
      }

      const captchaStr = await solveCaptcha(image);
      page = await visit.go("/vtop/login", { _csrf: csrf, username, password, captchaStr });
      if (/authorizedidx/i.test(page.text)) break;
      if (/invalid\s*captcha/i.test(page.text)) {
        if (attempt < CAPTCHA_TRIES) continue;
        return { success: false, message: "Invalid Captcha" };
      }
      if (/invalid\s*(user\s*name|login\s*id|user\s*id)\s*\/\s*password/i.test(page.text)) {
        return { success: false, message: "Invalid Username / Password" };
      }
      if (/months/i.test(page.text)) {
        return {
          success: false,
          message: "Please visit VTOP and change your password, it has expired after the usual 3 month period",
        };
      }
      return { success: false, message: "Login failed for an unknown reason." };
    }

    const home = parse(page.text);
    return {
      success: true,
      cookies: visit.cookieHeader(),
      csrf: input(home, 'input[name="_csrf"]'),
      authorizedID: input(home, "#authorizedID") || input(home, 'input[name="authorizedid"]') || username.toUpperCase(),
    };
  } finally {
    visit.close();
  }
}

/** `POST /api/events/login`, without the server seeing the password. */
export async function signInToEventHub(
  username: string,
  password: string,
): Promise<{ success: boolean; error?: string; jsessionid?: string }> {
  const visit = await SealedVisit.open("eventhubcc.vit.ac.in");
  try {
    const page = await visit.go("/EventHub/mainDashboard", { username, password, validateVitian: "1" });
    const id = visit.cookies.get("JSESSIONID");
    // Event Hub hands out a cookie even when it refuses, so look for its sign-in form.
    if (!id || /action=["']\/EventHub\/mainDashboard["']/i.test(page.text)) {
      return { success: false, error: "Failed to authenticate with Event Hub. Please check your credentials." };
    }
    const extra = visit.cookies.get("cookiesession1");
    return { success: true, jsessionid: extra ? `${id}; cookiesession1=${extra}` : id };
  } finally {
    visit.close();
  }
}

/** Signs in to Moodle and returns the session `POST /api/lms-data` reads with, or null if refused. */
export async function signInToMoodle(username: string, password: string): Promise<string | null> {
  const visit = await SealedVisit.open("lms.vit.ac.in");
  try {
    const form = parse((await visit.go("/login/index.php")).text);
    const logintoken = input(form, 'input[name="logintoken"]');
    const page = await visit.go("/login/index.php", { logintoken, username, password });
    const signedIn = /"sesskey":"[^"]+"/.test(page.text) && !parse(page.text).querySelector('input[name="logintoken"]');
    return signedIn ? visit.cookieHeader() : null;
  } finally {
    visit.close();
  }
}

export interface LinkedAccount {
  account: string;
  username: string;
  password: string;
  url: string | null;
  venueDate: string;
  seatLocation: string;
}

/** Reads VTOP's credentials page, the same way as the API's `parsers/credentials.ts`. */
export function parseLinkedAccounts(html: string): {
  credentials: LinkedAccount[];
  ranks: { name: string; rank: string }[];
} {
  const credentials: LinkedAccount[] = [];
  const ranks: { name: string; rank: string }[] = [];
  for (const table of parse(html).querySelectorAll("table.customTable")) {
    const headers = [...table.querySelectorAll("tr.tableHeader td")].map(words);
    if (headers.includes("Account")) {
      for (const row of table.querySelectorAll("tr.tableContent")) {
        const cells = [...row.querySelectorAll("td")];
        const account = words(cells[0]);
        if (!account) continue;
        credentials.push({
          account,
          username: words(cells[1]),
          password: words(cells[2]),
          url: cells[3]?.querySelector("a")?.getAttribute("href") || words(cells[3]) || null,
          venueDate: words(cells[4]),
          seatLocation: words(cells[5]),
        });
      }
    } else if (headers.includes("Name")) {
      for (const row of table.querySelectorAll("tr:not(.tableHeader)")) {
        const [name, rank] = [...row.querySelectorAll("td")].map(words);
        if (name && rank) ranks.push({ name, rank });
      }
    }
  }
  return { credentials, ranks };
}

/** The linked accounts page, read here so the server never receives those passwords. */
export async function fetchLinkedAccounts(session: {
  cookies: string | string[];
  authorizedID: string;
  csrf: string;
}): Promise<ReturnType<typeof parseLinkedAccounts>> {
  const header = Array.isArray(session.cookies) ? session.cookies.join("; ") : session.cookies;
  const cookies = header.split(";").flatMap((part) => {
    const eq = part.indexOf("=");
    const name = part.slice(0, eq).trim();
    return eq > 0 && !COOKIE_SETTINGS.test(name) ? [[name, part.slice(eq + 1).trim()] as const] : [];
  });
  const visit = await SealedVisit.open("vtopcc.vit.ac.in", cookies);
  try {
    const page = await visit.go("/vtop/proctor/viewStudentCredentials", {
      verifyMenu: "true",
      authorizedID: session.authorizedID,
      _csrf: session.csrf,
      nocache: String(Date.now()),
    });
    if (page.status >= 400) throw new Error(`VTOP answered ${page.status}`);
    return parseLinkedAccounts(page.text);
  } finally {
    visit.close();
  }
}
