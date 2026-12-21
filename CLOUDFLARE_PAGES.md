# Cloudflare Pages launch guide

## Hosting design

Cloudflare Pages hosts the React frontend for free, GitHub stores and deploys
the source, and Cloudflare supplies HTTPS for the `*.pages.dev` address and any
custom domain connected through Cloudflare. This repository also contains an
Express API with SQLite and file uploads. Pages cannot run that Node server or
provide its persistent disk, so the application is not complete until the API
is hosted or migrated to a Worker with D1/R2.

The frontend is prepared for a separately hosted API through
`VITE_API_ORIGIN`. Do not point this value at a URL ending in `/api`.

## 1. Publish source to GitHub

Create a private GitHub repository, add this project, and push the branch you
want to deploy. Confirm that no `.env`, database, upload, or secret file is
included; the repository `.gitignore` already excludes them.

## 2. Deploy the frontend on Cloudflare Pages

In Cloudflare Dashboard, open **Workers & Pages → Create application → Pages →
Connect to Git** and choose the GitHub repository.

Use these build settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` (or your chosen release branch) |
| Root directory | `frontend` |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |

Before the first production build, add Pages environment variables:

| Variable | Value |
| --- | --- |
| `VITE_API_ORIGIN` | public HTTPS API origin, e.g. `https://api.example.com` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth web client ID, only if Google Sign-In is enabled |

Cloudflare embeds `VITE_*` values into the browser bundle. Treat them as public:
never place passwords, API secrets, JWT secrets, SMTP credentials, or MoMo
credentials in Pages variables with this prefix.

Cloudflare Pages serves this React single-page application on deep links when
there is no top-level `404.html`. `frontend/public/_headers` adds browser-side
hardening headers and long-lived caching for hashed build assets.

## 3. Connect a domain and HTTPS

The initial `pages.dev` address already has HTTPS. For a custom domain, add it
under the Pages project’s **Custom domains** section and follow Cloudflare’s DNS
prompt. Keep the DNS zone on Cloudflare so it can issue and renew the HTTPS
certificate automatically. Once live, update the API `ALLOWED_ORIGINS` with the
exact frontend address, including `https://`.

## API launch blocker

The existing Express API writes SQLite data and uploaded files to disk. Cloudflare
Pages is static hosting and cannot safely run that workload. To stay fully in the
Cloudflare free tier, the next engineering phase is to migrate:

| Existing dependency | Cloudflare replacement |
| --- | --- |
| Express server | Cloudflare Worker / Pages Functions |
| SQLite file | D1 |
| `backend/uploads` disk | R2 |
| Node mail transport | email API or transactional email service |

Until that migration is completed, deploy the API to a host with persistent
storage, set its production secrets (`JWT_SECRET`, initial admin credentials,
SMTP and payment settings), then set both `PUBLIC_API_URL` and the Pages
`VITE_API_ORIGIN` to its public HTTPS address. Never use the former default
administrator password in production.
