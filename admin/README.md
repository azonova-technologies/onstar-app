# OnStar Admin

Desktop-web internal tool (designed for 1280 px and wider) for staff to load and publish the catalogue.
Standalone **Vite + React + TypeScript** SPA with its own `package.json`; it is **not** part of the Expo app
or an npm workspace. Feature 1 is the Series & episodes list.

Stack: React Router, TanStack Query, Zustand, Tailwind CSS 4, `@supabase/supabase-js` (pinned to the version the Expo app uses, 2.118.0), date-fns.

## Setup

```bash
cd admin
npm install
cp .env.example .env.local   # then fill in the two values
npm run dev                  # http://localhost:5173
```

Also run `npm install` at the repo root once: `src/lib/edge-functions.test.ts` imports
`supabase/functions/*`, and Vite reads the root `tsconfig.json` (which extends
`expo/tsconfig.base`) when transforming those files. Without root dependencies installed,
that one test file fails while everything else passes.

`.env.local` is gitignored. It holds only the **public** values:

| Variable | Where to find it |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase Dashboard → Project Settings → API (project `OnStar-Staging`) |
| `VITE_SUPABASE_ANON_KEY` | Same page: the anon / publishable key |

Never put a service-role key, a Cloudflare token or an R2 secret in a `VITE_` variable: Vite ships them to the browser.
Those belong in Supabase Edge Function secrets.

### Google sign-in

Sign-in is Supabase Google OAuth. In Dashboard → Authentication → URL Configuration add `http://localhost:5173`
(and later the Pages URL) to **Redirect URLs**. Google must already be enabled as a provider (the consumer app uses it).
Access is decided by the `admins` table: your Google email must be listed (lowercase). Anyone else sees "No access".

Add an admin (SQL Editor):

```sql
insert into public.admins (email, display_name) values ('someone@example.com', 'Someone');
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck, then production build to `dist/` |
| `npm run lint` | ESLint (type-aware) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`) |

## Database

Migrations live in the repo root `supabase/migrations/` (shared with the Expo app):

- `20261104194946` / `…195005` / `…195033`: recorded copies of the first admin schema (applied earlier, outside the repo).
- `20261105095350_admin_catalogue_v2.sql`: renames to the final schema, Stream/R2-ready columns, `admin_series_overview` view, RLS, `feedback.status`, `search_suggestions`.
- `20261105095429_admin_catalogue_advisor_fixes.sql`: advisor fixes.

Types: `src/types/database.ts` (Supabase `generate_typescript_types`, trimmed). The Expo app has no generated types yet; when it gets
them, put the copy at `src/types/database.ts` in the app, from the same command.

### Demo data

The 7 wireframe series are demo data kept **out of the migrations** so they can be removed:

```bash
# Seed (SQL Editor, or the CLI after `npx supabase@latest link --project-ref <ref>`)
npx supabase@latest db query --linked -f supabase/seed/admin_demo_seed.sql

# Remove it again (the Series page then shows "No series yet")
npx supabase@latest db query --linked -f supabase/seed/admin_demo_seed_cleanup.sql
```

Run both from the repo root. The seed also creates 3 `demo-user-N@demo.invalid` users, 3 feedback rows (badge = 3) and 5 search suggestions;
the cleanup removes all of it. Posters point at fake `https://demo.invalid/...` URLs (no R2 yet), except Kolkata Files, which has none.

## Deploy to Cloudflare Pages (later)

| Setting | Value |
| --- | --- |
| Root directory | `admin` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

Deep links such as `/series/ceo-secret-bride` work on Cloudflare Workers through `not_found_handling: "single-page-application"` in `wrangler.staging.jsonc`. Workers rejects a Pages-style `_redirects` catch-all (`/* /index.html 200`) as an infinite loop, so there is none. On Cloudflare Pages it would have to be added back.
Then add the Pages URL to Supabase **Redirect URLs**.

## Cloudflare setup for uploads (Feature 2)

The admin never holds a Cloudflare credential. Two Edge Functions do (`supabase/functions/admin-uploads`, `stream-webhook`; both deployed to OnStar-Staging).

1. **Stream:** Cloudflare dashboard (Onstar.tv.app account) → Stream → enable. Note the account id and the customer code (`customer-<code>.cloudflarestream.com`). Create an API token with **Stream: Edit**.
2. **R2:** R2 → enable (needs a payment method) → create bucket `onstar-posters` → Settings → **Public access** (r2.dev) → **CORS policy**:
   `[{"AllowedOrigins":["http://localhost:5173"],"AllowedMethods":["PUT","GET"],"AllowedHeaders":["Content-Type"],"MaxAgeSeconds":3600}]`
   (add the Pages URL later). R2 → Manage API tokens → create an **Object Read & Write** token for that bucket → note the access key id and secret.
3. **Secrets** (Supabase → Edge Functions → Secrets, or `npx supabase secrets set --project-ref nhaorkhjgwvophvqebsn KEY=value`):
   `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` (the r2.dev URL, no trailing slash), `ADMIN_ALLOWED_ORIGINS` (comma separated, default `http://localhost:5173`), `APP_PLAYBACK_ORIGINS` (comma separated, default `http://localhost:8081`), `STREAM_WEBHOOK_SECRET` (step 4).

   **Set `APP_PLAYBACK_ORIGINS` to the player app's real origin(s) *before the first upload*.** Stream bakes
   `allowedOrigins` into each video when its upload URL is created; a video uploaded without the production web
   origin uploads fine and shows "ready" here, but playback on the site fails CORS — and fixing the secret later
   does not repair existing videos. Repair with the dry-run-first script at the repo root:
   `CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_STREAM_TOKEN=… node scripts/fix-stream-allowed-origins.mjs https://<app-origin> [--apply]`.
4. **Register the webhook** (returns the signing secret; store it as `STREAM_WEBHOOK_SECRET`):
   ```bash
   curl -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/stream/webhook" \
     -H "Authorization: Bearer $CLOUDFLARE_STREAM_TOKEN" -H "Content-Type: application/json" \
     --data '{"notificationUrl":"https://nhaorkhjgwvophvqebsn.supabase.co/functions/v1/stream-webhook"}'
   ```
5. Optional public env for the admin (`.env.local`): `VITE_STREAM_CUSTOMER_CODE` (enables Preview episode), `VITE_APP_URL` (enables Preview in app).
