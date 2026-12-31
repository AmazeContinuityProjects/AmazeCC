# Private sign-in

With Private sign-in on, passwords are encrypted in the student's browser and
only VIT can open them. The AmazeCC server passes the sealed bytes on.

```
browser (libcurl.wasm, checks VIT's certificate)
   └─ wss://api.amazecc.com/api/relay/vtopcc.vit.ac.in:443  (sealed bytes only)
        └─ vtopcc.vit.ac.in:443
```

- App code: `src/lib/privateSignIn/`. `guard.ts` is the last check: every API
  request passes through it, and it refuses to send a password.
- Server code: `src/hono/vitRelay.ts` in amazecc-api.
- The server still receives the temporary VTOP, Event Hub and Moodle sessions,
  and uses them to load marks, attendance and so on. Don't claim otherwise.
- It never falls back to ordinary sign-in by itself. Keep it that way.

## Turning it on

1. Run the API with `VIT_RELAY=1`. Every server the app may use needs it.
2. Build the website with `NEXT_PUBLIC_PRIVATE_SIGNIN=1`, which shows the option.

## The encryption library

`public/private-signin/` holds [libcurl.js](https://github.com/ading2210/libcurl.js)
(LGPL-3.0, with curl and mbedTLS inside), built from source by `./build.sh`. The
only change is the list of trusted certificates in `certs/`: the three that
Sectigo, the company VIT uses, issues website certificates with. A browser
trusts well over a hundred companies.

- Rebuild when curl or mbedTLS publishes a security fix: update `COMMIT` in
  `build.sh`, run it, and sign in once to test.
- If VIT moves to another certificate company, Private sign-in stops connecting.
  Add the certificate that issued VIT's new one to `certs/` and rebuild.
