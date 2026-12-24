# Cloudflare Pages Functions

`api/[[path]].js` (backed by `../functions-lib/`) replaces the Node/Express API
using Cloudflare Pages Functions, D1, and R2 (with a D1 media storage fallback
when no `MEDIA` R2 bucket is bound).

## Required Cloudflare Pages Bindings & Secrets

| Binding / Variable | Type | Purpose |
| --- | --- | --- |
| `DB` | D1 database | Application state & media fallback (`student-hub-rwanda-db`) |
| `MEDIA` | R2 bucket (optional) | Large media object uploads (`student-hub-rwanda-media`) |
| `JWT_SECRET` | Secret | Session & admin token signing (32+ random characters) |
| `GOOGLE_CLIENT_ID` | Variable | Server-side verification of Google OAuth tokens |
| `VITE_GOOGLE_CLIENT_ID` | Variable | Client-side Google Sign-In button configuration |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | Secrets (optional) | Initial admin credentials seeded on first boot |
