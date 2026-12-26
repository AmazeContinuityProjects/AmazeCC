# "Try the new look"

This Worker sits in front of `amazecc.com` and shows each student the look they chose. The buttons in the app appear only while it is running (`GET /__look`).

- **Start:** `cd workers/look && wrangler deploy`, from the Cloudflare account that has `amazecc.com`.
- **Change the end date:** edit `NEW_LOOK_END` in `wrangler.toml` and deploy again.
- **Stop at once:** `wrangler delete`, or remove the route in Cloudflare. Everyone gets the normal site on their next visit.

## Before starting it

The free Workers plan allows 100,000 requests a day for the whole Cloudflare account.

1. In Cloudflare, open `amazecc.com` → Workers Routes and add the route `amazecc.com/_next/*` with Worker set to **None**. The normal site's app files then never count. The redesign's own files are in `/new/_next/`.
2. On the `amazecc.com/*` route choose **Fail open**, so the normal site keeps working if the limit is reached.
3. Check the site's daily requests in Cloudflare, without `/_next/`. If they are near the limit, use the paid plan for these days.

## The redesign's build

Build it with `NEXT_PUBLIC_ASSET_PREFIX=/new`; the build moves `_next` into `new/_next`.
