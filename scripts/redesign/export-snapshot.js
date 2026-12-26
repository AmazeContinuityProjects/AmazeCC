/*
 * AmazeCC: export your saved data WITHOUT any credentials.
 *
 * Paste this into the browser console on the AmazeCC site while signed in
 * (DevTools → Console). It downloads amazecc-snapshot.json with what the app
 * has saved (attendance, marks, timetable, calendar…), after removing every
 * password, token, cookie and session. Open the file and check it before
 * sharing: it still has your name, reg number and grades.
 */
(() => {
  // Keys that hold credentials or live sessions: never exported.
  const DROP_KEY =
    /pass|token|secret|cookie|session|csrf|dpop|cred|vault|jwt|otp|auth|koha_card|cabshare_user|eventHub|privateKey|^sb-|posthog|ph_/i;
  // Fields inside objects (e.g. IDs) that hold credentials.
  const DROP_FIELD = /pass|token|secret|cookie|session|csrf|jwt|otp|auth(?!orizedID)|key$/i;
  const scrub = (v) => {
    if (Array.isArray(v)) return v.map(scrub);
    if (v && typeof v === "object") {
      const out = {};
      for (const [k, x] of Object.entries(v)) if (!DROP_FIELD.test(k)) out[k] = scrub(x);
      return out;
    }
    return v;
  };
  const snap = {};
  const dropped = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (DROP_KEY.test(k)) {
      dropped.push(k);
      continue;
    }
    const raw = localStorage.getItem(k);
    try {
      snap[k] = JSON.stringify(scrub(JSON.parse(raw)));
    } catch {
      snap[k] = raw;
    }
  }
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), data: snap }, null, 1)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "amazecc-snapshot.json";
  a.click();
  console.log(`Exported ${Object.keys(snap).length} keys. Left out (credentials/sessions):`, dropped);
})();
