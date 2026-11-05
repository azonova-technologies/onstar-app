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

`public/_redirects` sends every path to `index.html` so deep links such as `/series/ceo-secret-bride` work.
Then add the Pages URL to Supabase **Redirect URLs**.
