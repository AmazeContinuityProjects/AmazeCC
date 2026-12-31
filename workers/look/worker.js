/**
 * Serves amazecc.com in the look each student chose.
 *
 * The app sets the cookie `amazecc_look=new`; this Worker then sends the
 * redesign's files instead of the normal site's. Both run on the same address,
 * so saved data, sign-in and notifications carry over.
 *
 * NEW_LOOK_URL  where the redesign is hosted
 * NEW_LOOK_END  after this moment everyone gets the normal site again
 */
const STATUS_PATH = "/__look";
const NEW_FILES = "/new/_next/";

export function wantsNewLook(cookieHeader) {
  return /(?:^|;\s*)amazecc_look=new(?:;|$)/.test(cookieHeader || "");
}

/** The redesign's host gets the path and nothing about the student: no cookies, no address. */
function newLookRequest(request, url, base) {
  const headers = new Headers();
  for (const name of ["accept", "if-none-match", "if-modified-since", "range"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Request(new URL(url.pathname + url.search, base), { method: request.method, headers, redirect: "manual" });
}

/** Pages and the service worker depend on the cookie, so nothing in between may keep a copy. */
function finish(response, url, look) {
  const type = response.headers.get("content-type") || "";
  const perLook = type.includes("text/html") || /\.(?:js|json|txt)$/.test(url.pathname);
  if (!perLook) return response;
  const out = new Response(response.body, response);
  out.headers.set("cache-control", "private, no-cache");
  out.headers.append("vary", "Cookie");
  out.headers.set("x-amazecc-look", look);
  return out;
}

export async function handle(request, env, fetcher = fetch, now = Date.now()) {
  const url = new URL(request.url);
  const end = Date.parse(env.NEW_LOOK_END || "");
  const open = Boolean(env.NEW_LOOK_URL) && now < end;

  if (url.pathname === STATUS_PATH) {
    return Response.json(
      { available: open, until: open ? env.NEW_LOOK_END : null },
      { headers: { "cache-control": "no-store" } },
    );
  }
  // Only reading pages and files is switched. Domain checks always come from the normal site.
  const switchable = ["GET", "HEAD"].includes(request.method) && !url.pathname.startsWith("/.well-known/");
  if (!open || !switchable) return finishSafe(await fetcher(request), url, "normal", switchable);

  const normal = () => fetcher(request);
  const redesign = () => fetcher(newLookRequest(request, url, env.NEW_LOOK_URL));
  const isNew = wantsNewLook(request.headers.get("cookie"));

  // The redesign keeps its app files in /new/, also for a page still open after switching back.
  if (url.pathname.startsWith(NEW_FILES)) return redesign();
  if (!isNew) return finish(await normal(), url, "normal");
  try {
    const res = await redesign();
    // The redesign's host has a problem: the normal site is better than an error.
    if (res.status < 500) {
      const location = res.headers.get("location");
      if (!location) return finish(res, url, "new");
      const target = new URL(location, env.NEW_LOOK_URL);
      const out = new Response(null, { status: res.status, headers: { "cache-control": "no-store" } });
      const own = target.origin === new URL(env.NEW_LOOK_URL).origin;
      out.headers.set("location", own ? target.pathname + target.search : target.href);
      return out;
    }
  } catch {
    // Fall through to the normal site.
  }
  return finish(await normal(), url, "normal");
}

function finishSafe(response, url, look, switchable) {
  return switchable ? finish(response, url, look) : response;
}

const worker = {
  // If anything in here breaks, Cloudflare sends the request straight to the normal site.
  fetch(request, env, ctx) {
    ctx.passThroughOnException();
    return handle(request, env);
  },
};

export default worker;
