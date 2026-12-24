# Cloudflare Pages Functions

`api/[[path]].js` is the Cloudflare-native API migration. It replaces the
Node/Express runtime for core authentication, profile management, listings,
favorites, budgeting, health checks, and R2 uploads.

Before it can serve requests, create the following Pages bindings:

| Binding | Type | Purpose |
| --- | --- | --- |
| `DB` | D1 database | application data |
| `MEDIA` | R2 bucket | uploads |
| `JWT_SECRET` | encrypted secret | token signing (32+ random characters) |

The function deliberately has no fallback secret and returns a service error
until its D1 binding exists. Existing Node routes for community calls, payment
flows, password reset emails, Google OAuth, verification, referrals, and the
full administrator suite need individual Worker-native ports; they must not be
advertised as working until that work is complete.
