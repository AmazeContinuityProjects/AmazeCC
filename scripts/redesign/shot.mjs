// Usage: node shot.mjs <outPrefix> [navLabel] [theme=light|dark]
// Opens the app (demo account, or the user's own account with LOGIN=1),
// screenshots at phone/tablet/desktop widths. Options: see HANDOFF.md §6.3.
//
// LOGIN=1 reads AMAZECC_VTOP_USER / AMAZECC_VTOP_PASS from
// ~/.config/amazecc/vtop.env (created by the user, chmod 600). The values are
// never printed or written anywhere by this script, and the throwaway Chromium
// profile (which would hold the session) is deleted on exit.
import { spawn } from "node:child_process";
import { appendFileSync, writeFileSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const [, , out = "shot", path = "/", theme = "light"] = process.argv;
const BASE = process.env.BASE || "http://localhost:3017";
const port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), "chr-"));
const cleanup = () => {
  try {
    rmSync(prof, { recursive: true, force: true });
  } catch {}
};
process.on("exit", cleanup);

function readVtopCredentials() {
  const file = join(homedir(), ".config/amazecc/vtop.env");
  let st;
  try {
    st = statSync(file);
  } catch {
    console.error(`LOGIN=1 needs ${file} (see HANDOFF.md §6.3).`);
    process.exit(2);
  }
  if ((st.mode & 0o077) !== 0) {
    console.error(`${file} must not be readable by others: run  chmod 600 ${file}`);
    process.exit(2);
  }
  const env = Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => {
        const i = l.indexOf("=");
        return [
          l.slice(0, i).trim(),
          l
            .slice(i + 1)
            .trim()
            .replace(/^["']|["']$/g, ""),
        ];
      }),
  );
  if (!env.AMAZECC_VTOP_USER || !env.AMAZECC_VTOP_PASS) {
    console.error(`${file} needs AMAZECC_VTOP_USER and AMAZECC_VTOP_PASS.`);
    process.exit(2);
  }
  return { user: env.AMAZECC_VTOP_USER, pass: env.AMAZECC_VTOP_PASS };
}
const chrome = spawn(
  "chromium-browser",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${prof}`,
    "--no-first-run",
    "--disable-gpu",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdio: "ignore" },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === "page");
    if (page) {
      ws = new WebSocket(page.webSocketDebuggerUrl);
      break;
    }
  } catch {}
  await sleep(200);
}
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
// CONSOLE_OUT=file.log: also append every page exception / console.error
// (full text, one per line) to that file, for a record of a run.
const logLine = (line) => {
  if (process.env.CONSOLE_OUT) appendFileSync(process.env.CONSOLE_OUT, line + "\n");
};
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === "Runtime.exceptionThrown") {
    console.log("EXC", JSON.stringify(d.params.exceptionDetails).slice(0, 400));
    logLine("EXC " + JSON.stringify(d.params.exceptionDetails));
  }
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
    console.log("CERR", JSON.stringify(d.params.args).slice(0, 300));
    logLine("CERR " + JSON.stringify(d.params.args));
  }
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evalJs = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send("Page.enable");
// INIT_JS='js': run in every document before its own scripts (e.g. to
// record what the loading screen shows from the first frame).
if (process.env.INIT_JS) await send("Page.addScriptToEvaluateOnNewDocument", { source: process.env.INIT_JS });
// DOWNLOAD_DIR=/path: let the page download files into that folder (e.g. to
// review generated PDFs).
if (process.env.DOWNLOAD_DIR)
  await send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: process.env.DOWNLOAD_DIR,
    eventsEnabled: false,
  }).catch(() => send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: process.env.DOWNLOAD_DIR }));
if (process.env.PRE_W)
  await send("Emulation.setDeviceMetricsOverride", {
    width: Number(process.env.PRE_W),
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
await send("Runtime.enable");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
await send("Page.navigate", { url: BASE + "/" });
await sleep(9000);
if (!process.env.ONBOARD)
  await evalJs(
    `["has_selected_interface","introDone","hasSeenPushPrompt","push_prompt_dismissed","busPromptDismissed"].forEach(k=>localStorage.setItem(k,"true"))`,
  );
if (process.env.SNAPSHOT) {
  // SNAPSHOT=/path/amazecc-snapshot.json (from export-snapshot.js): load a
  // signed-in student's saved data, which has no credentials. A placeholder
  // session marker makes the app open signed in; it can sign in to nothing,
  // so any sync just fails and the saved data stays on screen.
  const { data } = JSON.parse(readFileSync(process.env.SNAPSHOT, "utf8"));
  // No request may leave for the AmazeCC API or VTOP: nothing syncs, signs in
  // or overwrites the snapshot.
  await send("Network.enable");
  await send("Network.setBlockedURLs", {
    urls: ["*amazecc*api*", "*api.amazecc*", "*vtop*", "*workers.dev*", "*supabase*", "*posthog*"],
  });
  await evalJs(`(() => {
    localStorage.clear();
    const d = ${JSON.stringify(data)};
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
    localStorage.setItem("vtopSession", JSON.stringify({ cookies: ["snapshot-placeholder"], fetchedAt: Date.now() }));
    // The app opens signed in only with a username and password on file:
    // a placeholder, never used (requests are blocked above).
    const ids = (() => { try { return JSON.parse(d.IDs || "{}"); } catch { return {}; } })();
    localStorage.setItem("IDs", JSON.stringify({ ...ids, VtopUsername: ids.VtopUsername || d.username || "snapshot", VtopPassword: "snapshot-placeholder" }));
    localStorage.setItem("username", ids.VtopUsername || "snapshot");
    localStorage.setItem("password", "snapshot-placeholder");
    ["has_selected_interface","introDone","hasSeenPushPrompt","push_prompt_dismissed","busPromptDismissed","fresherWelcomeDismissed"].forEach(k=>localStorage.setItem(k,"true"));
    return Object.keys(d).length;
  })()`).then((n) => console.log("snapshot: loaded", n, "keys"));
  await send("Page.navigate", { url: BASE + "/" });
  await sleep(12000);
} else if (process.env.LOGIN) {
  const { user, pass } = readVtopCredentials();
  // Open the sign-in form.
  await evalJs(
    `(() => { const b=[...document.querySelectorAll("button,a")].find(e=>/^\\s*(sign in with vtop|get started)\\s*$/i.test(e.textContent)); b&&b.click(); })()`,
  );
  for (let i = 0; i < 30; i++) {
    await sleep(2000);
    if (await evalJs(`!!document.querySelector('input[autocomplete="current-password"]')`)) break;
  }
  // React-controlled inputs: set through the native setter, then fire input.
  // The values travel only over the local DevTools socket; the result is not logged.
  const filled = await evalJs(`(() => {
    const set = (el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const u = document.querySelector('input[autocomplete="username"]');
    const p = document.querySelector('input[autocomplete="current-password"]');
    if (!u || !p) return false;
    set(u, ${JSON.stringify(user)});
    set(p, ${JSON.stringify(pass)});
    p.form?.requestSubmit ? p.form.requestSubmit() : p.form?.submit();
    return true;
  })()`);
  if (!filled) {
    console.error("login: the sign-in form did not open.");
    process.exit(1);
  }
  console.log("login: submitted (credentials not shown)");
  // First sync can take a few minutes on VTOP.
  for (let i = 0; i < 150; i++) {
    await sleep(3000);
    const t = (await evalJs("document.body.innerText")) || "";
    // The greeting changes with the hour, so look for the bottom bar or sidebar.
    if (
      /set up my home screen/i.test(t) ||
      (await evalJs(`!!document.querySelector(".mobile-bottom-nav-bar, [data-sidebar-nav]")`))
    )
      break;
    if (/invalid|incorrect|wrong password|locked/i.test(t) && i > 2) {
      console.error("login: VTOP rejected the sign-in (see the app's message).");
      break;
    }
  }
  await evalJs(
    `["has_selected_interface","introDone","hasSeenPushPrompt","push_prompt_dismissed","busPromptDismissed","fresherWelcomeDismissed"].forEach(k=>localStorage.setItem(k,"true"))`,
  );
  await send("Page.navigate", { url: BASE + "/" });
  await sleep(15000);
} else if (process.env.GUEST) {
  // GUEST=1: stay signed out (landing page / sign-in screens).
} else {
  // enter demo
  const clicked = await evalJs(
    `(() => { const b=[...document.querySelectorAll('button,a')].find(e=>/^\s*try the demo\s*$/i.test(e.textContent)); if(b){b.click(); return b.textContent.trim();} return null })()`,
  );
  console.log(
    "demo button:",
    clicked,
    await evalJs(
      `Object.keys([...document.querySelectorAll("button")].find(e=>/try the demo/i.test(e.textContent))).join(",")`,
    ),
  );
  for (let i = 0; i < 60; i++) {
    await sleep(2000);
    const t = await evalJs("document.body.innerText");
    if (i % 3 == 0)
      await evalJs(
        `(() => { const b=[...document.querySelectorAll("button")].find(e=>/^\\s*try the demo\\s*$/i.test(e.textContent)); b&&b.click(); })()`,
      );
    if (t && !/Your VIT life/.test(t) && t.length > 200) break;
  }
}
await sleep(5000);
console.log("url:", await evalJs("location.href"), await evalJs("document.body.innerText.slice(0,200)"));
await evalJs(
  `['has_selected_interface','introDone','hasSeenPushPrompt','push_prompt_dismissed','busPromptDismissed'].forEach(k=>localStorage.setItem(k,'true'))`,
);
await evalJs(
  `localStorage.setItem('theme', ${JSON.stringify(theme)}); document.documentElement.classList.toggle('dark', ${theme !== "light"}); document.documentElement.classList.toggle('night', ${theme === "night"})`,
);
// PRE_JS='...': run a snippet in the page before the reload, e.g. to flip a
// setting: PRE_JS='const s=JSON.parse(localStorage.settings||"{}");s.showGpa=true;localStorage.settings=JSON.stringify(s)'
if (process.env.PRE_JS) await evalJs(process.env.PRE_JS);
if (!process.env.NO_RELOAD) {
  await send("Page.navigate", { url: BASE + "/" });
  await sleep(15000);
}
if (!process.env.ONBOARD)
  await evalJs(
    `(() => { const b=[...document.querySelectorAll("button,a")].find(e=>/proceed to dashboard|go to home/i.test(e.textContent)); b&&b.click(); })()`,
  );
await sleep(6000);
// ROUTE=/ffcs/ opens a URL path directly (after demo sign-in), instead of
// clicking a nav label.
if (process.env.ROUTE) {
  await send("Page.navigate", { url: BASE + process.env.ROUTE });
  await sleep(Number(process.env.NAV_WAIT || 12000));
}
if (path !== "/") {
  await evalJs(
    `(() => { const b=(() => { const want=${JSON.stringify(path.toLowerCase())}; const match=(e)=>e.offsetParent && (e.textContent.trim().toLowerCase()===want || (e.getAttribute("aria-label")||"").toLowerCase().startsWith(want)); return [...document.querySelectorAll("[data-sidebar-nav], .mobile-bottom-nav-bar button")].find(match) || [...document.querySelectorAll("button,a,[role=button]")].find(match); })(); b&&b.click(); return !!b })()`,
  );
  await sleep(Number(process.env.NAV_WAIT || 20000));
}
console.log(
  "after reload:",
  (await evalJs("document.body.innerText")).slice(0, Number(process.env.TEXT_LEN || 150)).replace(/\n/g, " | "),
);

if (process.env.CLICK_SEL) {
  await evalJs(
    `(() => { const el=[...document.querySelectorAll(${JSON.stringify(process.env.CLICK_SEL)})].find(e=>e.offsetParent); el&&el.click(); return !!el })()`,
  );
  await sleep(2500);
}
// CLICK_TEXTS="Modules|Payments": click each visible button/link whose text
// or aria-label starts with the word, in order (to reach screens not in nav).
for (const word of (process.env.CLICK_TEXTS || "").split("|").filter(Boolean)) {
  const ok = await evalJs(
    `(() => { const w=${JSON.stringify(word.toLowerCase())}; const el=[...document.querySelectorAll("button,a,[role=button],[role=menuitem]")].find(e=>e.offsetParent && ((e.textContent||"").trim().toLowerCase().startsWith(w) || (e.getAttribute("aria-label")||"").toLowerCase().startsWith(w))); el&&el.click(); return !!el })()`,
  );
  console.log("click", word, ok);
  if (!ok && process.env.DEBUG_CLICK)
    console.log(
      await evalJs(
        `[...document.querySelectorAll("button,a,[role=button]")].filter(e=>e.offsetParent).map(e=>((e.getAttribute("aria-label")||e.textContent||"").trim().slice(0,30))).filter(Boolean).join(" ; ")`,
      ),
    );
  await sleep(Number(process.env.CLICK_WAIT || 4000));
}
// A11Y=1: list controls with no accessible name, unlabeled fields, images
// without alt, and a missing aria-current in the nav (R11).
if (process.env.A11Y) {
  const res = await evalJs(`(() => {
    const vis = (e) => !!(e.offsetParent || e.getClientRects().length);
    const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("title") || (e.getAttribute("aria-labelledby") && document.getElementById(e.getAttribute("aria-labelledby"))?.textContent) || e.textContent || "").trim();
    const desc = (e) => e.tagName.toLowerCase() + "." + String(e.className).split(" ").slice(0, 5).join(".");
    const out = [];
    for (const e of document.querySelectorAll("button, a[href], [role=button], [role=tab], [role=menuitem]")) if (vis(e) && !name(e) && !e.querySelector("img[alt]:not([alt=''])")) out.push("NONAME " + desc(e));
    for (const e of document.querySelectorAll("input:not([type=hidden]), select, textarea")) { if (!vis(e)) continue; const id = e.id; const lab = (id && document.querySelector("label[for='" + id + "']")) || e.closest("label"); if (!lab && !e.getAttribute("aria-label") && !e.getAttribute("aria-labelledby") && !e.getAttribute("title")) out.push("NOLABEL " + desc(e) + " ph=" + (e.getAttribute("placeholder") || "")); }
    for (const e of document.querySelectorAll("img")) if (vis(e) && !e.hasAttribute("alt")) out.push("NOALT " + (e.getAttribute("src") || "").slice(-40));
    if (!document.querySelector("[aria-current]")) out.push("NO aria-current anywhere");
    return [...new Set(out)].slice(0, 40).join("\\n");
  })()`);
  console.log("A11Y\n" + (res || "clean"));
}
// ONLY_W=720: a single custom width (720 = a 1440 window at 200% zoom).
// KEYS="Tab*6,Enter": real key presses (Input.dispatchKeyEvent) before the
// capture, e.g. to check keyboard focus order. Also prints what has focus.
for (const tok of (process.env.KEYS || "").split(",").filter(Boolean)) {
  const [key, times] = tok.split("*");
  for (let i = 0; i < Number(times || 1); i++) {
    const code = key === "Tab" ? "Tab" : key === "Enter" ? "Enter" : key === "Escape" ? "Escape" : key;
    const vk = { Tab: 9, Enter: 13, Escape: 27 }[key] || 0;
    await send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk });
    await sleep(150);
  }
  await sleep(400);
}
// DRAGS="selector|dy|ms;...": real mouse drags (Input.dispatchMouseEvent)
// from the centre of the first visible match, dy px down over ms, then
// release; logs the open dialog's transform mid-drag and 800ms after
// release (checks sheet drag-to-dismiss and snap-back).
for (const tok of (process.env.DRAGS || "").split(";").filter(Boolean)) {
  const [sel, dyS, msS] = tok.split("|");
  const dy = Number(dyS),
    ms = Number(msS || 300);
  const pt = JSON.parse(
    (await evalJs(
      `(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.getClientRects().length); if(!e) return "null"; const r=e.getBoundingClientRect(); return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2}) })()`,
    )) || "null",
  );
  if (!pt) {
    console.log("DRAG no element", sel);
    continue;
  }
  const probe = `(() => { const d=[...document.querySelectorAll("[role=dialog]")]; return d.length ? d.map(e=>Math.round(e.getBoundingClientRect().top)+"px").join(",") : "closed" })()`;
  const before = await evalJs(probe);
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: pt.x,
    y: pt.y,
    button: "left",
    buttons: 1,
    clickCount: 1,
  });
  const steps = Math.max(4, Math.round(ms / 16));
  let mid = "";
  for (let i = 1; i <= steps; i++) {
    await send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: pt.x,
      y: pt.y + (dy * i) / steps,
      button: "left",
      buttons: 1,
    });
    await sleep(ms / steps);
    if (i === steps && !process.env.DRAG_FAST) mid = await evalJs(probe);
  }
  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: pt.x,
    y: pt.y + dy,
    button: "left",
    buttons: 0,
    clickCount: 1,
  });
  await sleep(800);
  console.log(
    "DRAG",
    sel,
    dy + "px/" + ms + "ms",
    "top before",
    before,
    "at release",
    mid,
    "after",
    await evalJs(probe),
  );
}
// UPLOAD="css selector|/abs/file": set a file input's files (real upload).
if (process.env.UPLOAD) {
  const [sel, file] = process.env.UPLOAD.split("|");
  const root = (await send("DOM.getDocument", { depth: 1 })).result.root;
  const nodeId = (await send("DOM.querySelector", { nodeId: root.nodeId, selector: sel })).result?.nodeId;
  if (!nodeId) console.log("UPLOAD no element", sel);
  else {
    await send("DOM.setFileInputFiles", { nodeId, files: [file] });
    console.log("UPLOAD ok", sel);
  }
  await sleep(Number(process.env.UPLOAD_WAIT || 4000));
}
// EVAL="js expression": print its value just before the capture.
if (process.env.EVAL) console.log("EVAL", await evalJs(process.env.EVAL));
if (process.env.KEYS)
  console.log(
    "FOCUS",
    await evalJs(
      `(() => { const e=document.activeElement; return e ? (e.tagName+" | "+(e.getAttribute("aria-label")||e.textContent||"").trim().slice(0,50)) : "none" })()`,
    ),
  );
const SIZES = process.env.ONLY_W
  ? [[`w${process.env.ONLY_W}`, Number(process.env.ONLY_W), 900, Number(process.env.ONLY_W) < 800]]
  : process.env.ONLY_TABLET
    ? [["tablet", 820, 1180, true]]
    : process.env.ONLY_ZOOM
      ? // At a 1440px desktop viewport, browser zoom at 200% leaves a 720px CSS
        // layout viewport. This makes that accessibility check repeatable without
        // changing the ordinary desktop screenshots.
        [["zoom-200", 720, 900, false]]
      : process.env.ONLY_DESKTOP
        ? [["desktop", 1440, 900, false]]
        : process.env.ONLY_PHONE
          ? [["phone", Number(process.env.PHONE_W || 390), 844, true]]
          : [
              ["phone", 390, 844, true],
              ["tablet", 820, 1180, true],
              ["desktop", 1440, 900, false],
            ];
if (process.env.KEY_WALK) {
  await evalJs("document.body.focus()");
  const stops = [];
  for (let i = 0; i < Number(process.env.KEY_WALK || 20); i++) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    stops.push(
      await evalJs(
        `(() => { const e=document.activeElement; return [e?.tagName, e?.getAttribute('aria-label') || e?.getAttribute('title') || e?.textContent?.trim().replace(/\\s+/g, ' ').slice(0, 48) || 'unnamed'].join(': '); })()`,
      ),
    );
  }
  console.log("KEY_WALK\n" + stops.join("\n"));
}
// BATCH_DIR=/dir BATCH_ROUTES="home=/,calendar=/?tab=calendar"
// BATCH_SIZES="mobile-1:360:780:1,pc-1:1280:800:0": after the one-time setup
// (demo + theme), capture every route at every size into
// <dir>/<size label>/<route name>.png, then exit. One browser for the lot.
if (process.env.BATCH_DIR) {
  const { mkdirSync } = await import("node:fs");
  const routes = process.env.BATCH_ROUTES.split(",").map((r) => [
    r.slice(0, r.indexOf("=")),
    r.slice(r.indexOf("=") + 1),
  ]);
  const sizes = process.env.BATCH_SIZES.split(",").map((x) => x.split(":"));
  for (const [label, sw, sh, sm] of sizes) {
    const w = Number(sw),
      h = Number(sh);
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: sm === "1" });
    mkdirSync(`${process.env.BATCH_DIR}/${label}`, { recursive: true });
    for (const [name, route] of routes) {
      await send("Page.navigate", { url: BASE + route });
      await sleep(Number(process.env.NAV_WAIT || 6000));
      const shot = (await send("Page.captureScreenshot", { format: "png" })).result;
      writeFileSync(`${process.env.BATCH_DIR}/${label}/${name}.png`, Buffer.from(shot.data, "base64"));
      console.log("BATCH", label, name);
    }
  }
  ws.close();
  chrome.kill();
  cleanup();
  process.exit(0);
}
for (const [name, w, h, mobile] of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  await sleep(2500);
  // SIZE_EVAL="js": run after this size is applied (measure layout per size).
  if (process.env.SIZE_EVAL) {
    await sleep(800);
    console.log("SIZE_EVAL", name, await evalJs(process.env.SIZE_EVAL));
  }
  const full = process.env.FULL && name === "phone";
  const dims = full ? (await send("Page.getLayoutMetrics")).result.cssContentSize : null;
  const { result } = await send(
    "Page.captureScreenshot",
    full
      ? {
          format: "png",
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: w, height: Math.min(dims.height, 6000), scale: 1 },
        }
      : { format: "png" },
  );
  writeFileSync(`${out}-${name}.png`, Buffer.from(result.data, "base64"));
}
const errs = await evalJs(`document.title`);
console.log("title:", errs);
ws.close();
chrome.kill();
cleanup();
process.exit(0);
