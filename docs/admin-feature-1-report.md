# OnStar Admin — Feature 1: Series & episodes list — Implementation Report

**Project:** OnStar Admin (desktop-web internal tool for the OnStar vertical short-drama demo)
**Date:** 2026-11-05
**Repository:** https://github.com/azonova-technologies/onstar-app · **Folder:** `D:\Azonova\code\demo_app\onstar-app`
**Branch:** `feat/admin-series-list`, **cut fresh from `main` at `a81edd8`** (the branch in the brief did not exist, see `docs/admin-feature-1-step0-audit.md`). Committed locally, **not pushed**.
**Supabase project:** `OnStar-Staging` (`nhaorkhjgwvophvqebsn`). Migrations **are applied** there (§3).
**Status:** Built. `npm install`, `lint`, `typecheck`, `build` and `vitest` (30 tests) pass in `/admin`; the Expo app's lint passes and its typecheck is unchanged (15 errors that also exist on `main`, §6). **Not done: the browser run with Google sign-in, the demo seed, and every check that depends on them** (§5). I cannot sign in to Google for you, and you asked me to ask before seeding.

Decision letters restart at A for this feature. A–H are your brief's locked decisions; the audit-time answers are "Q1"–"Q7"; the rest are mine.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Your brief | Locked decisions 1–8, §3 audit, §4 repo setup, §5 schema, §6 seed, §7 UI, §8 quality, §9 verification |
| Wireframe PDF | **Not rendered into my context** (the read returned only "PDF file read"). I built from the brief's table and rules. A visual comparison against p.1 and p.5 (#8, #10, #14) is still open |
| `docs/feature-6.5-delete-account-report.md` | Report structure |
| `docs/admin-feature-1-step0-audit.md` | The audit, the reconciliation and the consumer-app mock-data audit |
| Supabase MCP | `list_tables`, `list_migrations`, policies, `apply_migration`, `get_advisors`, `generate_typescript_types`, `get_publishable_keys` |
| Your answers | Project and admin email confirmed; branch cut fresh; reconciliation and six deviations approved; Monsoon Hearts = 7 episodes (5 ready, 1 processing, 1 uploading); demo `auth.users` for feedback; fake `demo.invalid` posters; search suggestions in a small table |

## 2. What was built

### Admin app (`/admin`, Vite + React + TypeScript, own `package.json`, not a workspace)

- **Routes:** `/login` (Google), `/` (series list), `/series/new` and `/series/:id` (placeholder "Built in the next feature" + back link), `/soon/:section` (Coming soon), `*` → Coming soon. A guard: no session → `/login`; signed in but `is_admin()` false → "No access" + Sign out; check failed → "Couldn't check access" + Try again.
- **Left nav** in the brief's order, with `SOON` tags, a live Support tickets badge (count of `feedback` rows with status `new` or `open`, TanStack Query, 30 s stale, refetch on focus; hidden when 0 or on error), and a footer with initials, name, "Admin · Google sign-in" and Sign out.
- **Coming soon (#14):** eyebrow, "Coming soon", one sentence per section, "Back to Series".
- **Series list:** header "Series" with "{n} series · {live} live" and **+ New series**; client-side search (title or tag, case-insensitive) with the placeholder "Search by title or tag…"; pills All · Live · Draft · Needs attention (Unpublished only under All); columns SERIES | STATUS | EPISODES | FREE | HERO | UPDATED | Open; sort status → hero (empty last) → newest; one query on `admin_series_overview` (stale 30 s, refetch on focus). States: loading = blank, empty (#8), error (#10) with Try again, and an inline "No series match".
- **Rules live in two places only:** `src/lib/format.ts` (dates, sub-line, episode lines, labels; unit-tested) and the view (`needs_attention` and every count). Components only render them. Sorting, filtering and search are in `series-rules.ts` (tested).
- **No mock data anywhere.** Every number comes from Supabase. No `any`, no secrets in the frontend; only `VITE_SUPABASE_URL` and the public anon key.

### Database (applied to OnStar-Staging)

| Migration (DB version) | Repo file |
| --- | --- |
| `20261104194946` `admin_catalogue_schema`, `…195005` `admin_catalogue_seed`, `…195033` `admin_catalogue_fix_search_path` | Recorded copies (they were applied outside the repo on 2026-11-04) |
| **`20261105095350` `admin_catalogue_v2`** | `supabase/migrations/20261105095350_admin_catalogue_v2.sql` |
| **`20261105095429` `admin_catalogue_advisor_fixes`** | `supabase/migrations/20261105095429_admin_catalogue_advisor_fixes.sql` |

v2: renames to the spec (`status`/`run_status`, `free_episode_count`, `hero_position`, `position`, `video_status`), drops `episodes.access`, adds the Stream/R2-ready columns (`stream_uid`, `poster_r2_key`, `error_reason`, `duration_seconds`, `thumbnail_url`, `is_published`, `published_at`, `upload_started_at`, `cliffhanger`, `title`, `trending_rank`, `updated_by`, `published_at`, `like_count`), `admins.display_name` + lowercase check, a hardened `is_admin()` (stable, security definer, empty `search_path`, lowercase email compare, `authenticated` only), `updated_at` / `updated_by` triggers and a trigger that bumps the parent series on any episode change, `feedback.status` (`new` | `open` | `resolved`, default `new`), the `search_suggestions` table, the `admin_series_overview` view (`security_invoker = true`, `authenticated` only), and RLS: the public sees only live series and only published + ready episodes of them; admins have full CRUD on series, episodes and admins and read + update-status on feedback (users stay insert-only).

### Demo seed (not run)

`supabase/seed/admin_demo_seed.sql` and `admin_demo_seed_cleanup.sql`. Fixed ids (series keep the app's slugs; episodes `5eed0000-…`; 3 demo users `…0d000N`; feedback `…0f000N`). The seed first removes the legacy rows the 2026-11-04 migration inserted, then inserts the 7 series, their episodes, 3 `demo-user-N@demo.invalid` users, 3 feedback rows (2 `new`, 1 `open`: badge = 3) and 5 search suggestions. Fake `https://demo.invalid/posters/...` URLs for six series; Kolkata Files has none. Triggers are switched off inside the seed so the `updated_at` values stick.

### Other

- **Expo app untouched.** `tsconfig.json` excludes `admin`, `eslint.config.js` ignores `admin/**`, Jest ignores `<rootDir>/admin/`, `.gitignore` covers `admin/node_modules`, `dist`, `.env.local`. There is no Metro config; Metro only bundles what the app imports.
- `admin/README.md`: setup, env, Google redirect URL, seed and cleanup commands, Pages deploy (root `admin`, build `npm run build`, output `dist`) and `public/_redirects` for deep links.
- `.claude/launch.json`: an `admin` preview entry (port 5173).

## 3. Decisions

| # | Decision |
| --- | --- |
| A | Standalone Vite + React + TS SPA in `/admin`, no workspace (brief) |
| B | Same Supabase project; migrations in the root `supabase/migrations/` (brief) |
| C | Google OAuth + `admins` allowlist; no roles; plain No access (brief) |
| D | Fresh branch from `main` (**Q**: the old branch did not exist) |
| E | Schema Stream/R2-ready, no Cloudflare calls, no mock data (brief) |
| F | Badge = live count of open feedback (brief) |
| G | `/series/:id` and `/series/new` placeholders (brief) |
| H | Seed the 7 wireframe series as removable demo data (brief) |
| Q1 | Monsoon Hearts: 7 episodes (5 ready, 1 processing, 1 uploading) → "5 ready of 7 added" |
| Q2 | Reconciliation approved: renames, `access` dropped |
| Q3 | Six deviations approved: text slug ids; `cast_members` kept; lowercase genre/language ids; `published_at` + `like_count`; `access` dropped; `last-maharani` id |
| Q4 | Feedback seed uses demo `auth.users` rows |
| Q5 | Fake `demo.invalid` posters for six series, Kolkata Files none |
| Q6 | Search suggestions in a table (`search_suggestions`: term, position; public read, admin write) |
| I | `is_admin()` is asked from the database (`rpc('is_admin')`), so the allowlist is enforced by the same rule as RLS |
| J | An unreadable row (null id/title/status) is skipped rather than shown wrong |
| K | "N min ago" is never below 1 (a future timestamp reads "1 min ago") |
| L | Time zone via `@date-fns/tz` (`Asia/Kolkata`, no DST); days are counted in IST |
| M | Needs attention is the view's boolean only; the page never recomputes it |

## 4. Layout

Desktop only: a 1280 px minimum page width, a 256 px left nav, a bordered table in black and white wireframe styling, status pills (Live filled, Draft dashed, Unpublished grey), warnings in amber and red. Rows are `<li>` in a `<ul>`; filters are `aria-pressed` buttons; the search box has a label; Open has a per-row accessible name ("Open <title>").

## 5. Verification

| Check | Result |
| --- | --- |
| `npm install` (admin) | OK |
| `npm run lint` (admin) | 0 problems |
| `npm run typecheck` (admin) | 0 errors |
| `npm run build` (admin) | OK (one 533 kB chunk warning) |
| `npx vitest run` (admin) | **2 files, 30 tests pass**: sub-lines for every status, warnings (pluralising, zero parts), labels, initials; `formatUpdated` around midnight IST (00:10 and 23:59 IST, UTC day vs IST day, month boundary), sort/filter/search/header counts |
| Root Expo `npm run lint` | 0 problems |
| Root Expo `npm run typecheck` | **15 errors, identical on `main`** with the same `npm ci` (`tabIndex` is not in React Native's `TextProps`, in 14 existing screens). My change adds none and nothing in `admin/` is checked |
| View against the existing data | Counts correct for all 7 legacy rows (e.g. Midnight Witness 8 live / 1 failed / 9 added; Monsoon Hearts 5 ready / 1 processing / 1 uploading) |
| Browser (built-in), no session | `/` redirects to `/login`; the Continue with Google page renders; no console errors |
| **Not run** | Google sign-in; the list row by row against p.1; each filter, search, empty state (cleanup then re-seed), error state (bad URL), SOON pages, badge = 3, No access with a non-allowlisted email; dark/other widths. **Reason:** Google sign-in needs your credentials, and the seed needs your go |

**To finish the browser checks (about 5 minutes):** say "run the seed" (or run it yourself), add `http://localhost:5173` to Supabase → Authentication → URL Configuration → Redirect URLs, then `cd admin && npm run dev` and sign in. Expected after the seed (sorted):

| Series | Status | Episodes | Free | Hero | Warnings |
| --- | --- | --- | --- | --- | --- |
| CEO's Secret Bride | Live | 12 live of 60 planned | EP 1–4 | ★ #1 | – |
| Return of the Heiress | Live | 10 live of 80 planned | EP 1–4 | ★ #2 | – |
| Midnight Witness | Live | 8 live of 40 planned | EP 1–3 | ★ #3 | 1 failed upload |
| Bengaluru Roommates | Live | 12 live of 12 | EP 1–4 | ☆ | – |
| Monsoon Hearts | Draft | 5 ready of 7 added | EP 1–4 | ☆ | 1 processing · 1 uploading |
| Kolkata Files | Draft | 0 ready · no episodes yet | EP 1–4 | ☆ | Poster missing |
| The Last Maharani | Unpublished | 10 ready of 10 | EP 1–4 | ☆ | – |

Header: "7 series · 4 live". Needs attention: Midnight Witness and Kolkata Files. Badge: 3.
**Until the seed runs, the DB holds the legacy rows with no posters, so all 7 show "Poster missing" and Needs attention.**

## 6. Issues found

| Issue | Handling |
| --- | --- |
| The branch `feat/admin-series-list` did not exist | Cut fresh from `main` |
| Live DB already had an unversioned partial schema and a seed inside migration history | Recorded in the repo, reconciled by v2; the demo seed is now removable |
| `feedback` grants only column-level `insert` to `authenticated` (by 6.4's design) | v2 adds `select` and `update (status)` for the admin policies only |
| Advisor WARN: `is_admin()` callable by `anon`; `handle_new_user()` and `rls_auto_enable()` callable via `/rest/v1/rpc` | Revoked from `public`/`anon`; the two helpers also from `authenticated`. `is_admin()` keeps `authenticated` because RLS calls it |
| Advisor WARN: feedback insert policy re-evaluated `auth.*()` per row (6.4) | Policy recreated with `(select auth.uid())` |
| Advisor INFO: `series.updated_by` FK unindexed | Index added |
| **Root `npm run typecheck` fails on `main`** (15 `tabIndex` errors) after a fresh `npm ci` | Not touched; flagged as a follow-up |
| The shell failed on very large heredocs; files were written with the editor instead | None needed |

**Advisors after the changes (security):** remaining are WARN `is_admin()` executable by `authenticated` (required by RLS; the function only returns a boolean about the caller), WARN "anonymous access policies" on `admins`, `episodes`, `feedback`, `profiles`, `search_suggestions`, `series`, `storage.objects` (these `to authenticated` policies also match guest users, who use Supabase anonymous sign-in; the admin ones check the email, which guests don't have), WARN leaked-password protection off (the app has no passwords; a dashboard toggle), INFO `coins` has RLS and no policy (not this feature).
**Performance:** INFO unused indexes on `feedback` (including the new `feedback_status_idx`; the badge uses it, it is just unused so far). Nothing else.

## 7. Deviations from the brief

- The branch was created, not continued (it did not exist).
- `series.id` stays a text slug (UUIDs only for episodes, demo users, feedback); `cast_members` not `cast`; lowercase genre/language ids; `published_at` and `like_count` added (all approved).
- `search_suggestions` table added (you asked for it).
- Three earlier migrations were copied into the repo so a fresh database can replay history (the seed one now only inserts the first admin; the demo rows moved to the seed script).
- Admin name in the footer comes from the Google profile (`full_name`), falling back to the email; `admins.display_name` exists but is not read yet.
- The brief's "fixed UUIDs" for series are the slug ids.

## 8. Manual steps

**Now:**
1. Supabase → Authentication → URL Configuration → add `http://localhost:5173` to Redirect URLs (Google must already be enabled).
2. Tell me to run the seed, or paste `supabase/seed/admin_demo_seed.sql` into the SQL Editor. Cleanup: `admin_demo_seed_cleanup.sql`.

**Before feature 2 (Cloudflare):**
1. **Stream:** enable Stream on the account; create an API token with Stream edit; note the account id and the customer subdomain code (`customer-<code>.cloudflarestream.com`).
2. **R2:** create a bucket (e.g. `onstar-posters`); enable the public URL (r2.dev for the demo, or a custom domain); add a **CORS** rule allowing `PUT` from the admin origins (`http://localhost:5173`, the Pages URL) and `GET` from the app origins.
3. **Secrets in Supabase Edge Function secrets** (never `VITE_` variables): `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL`, `STREAM_WEBHOOK_SECRET`.
4. Later: a Stream webhook Edge Function sets `video_status`, `duration_seconds`, `thumbnail_url` by `stream_uid`; uploads stuck in `uploading` over 2 hours count as failed (commented in the schema; not built).

## 9. Git

| Step | Detail |
| --- | --- |
| Base | `main` at `a81edd8` → `git switch -c feat/admin-series-list` |
| Commits | Logical commits on the branch (§ "Commits" below); **nothing pushed** |
| Next | `git push -u origin feat/admin-series-list`, open a PR, squash-merge, then `git branch -D feat/admin-series-list` |

Commits: (1) schema migrations; (2) demo seed and cleanup; (3) admin app; (4) Expo config exclusions; (5) docs.

## 10. Consumer app: to-do for `feat/catalogue-live-data`

Full per-file table in `docs/admin-feature-1-step0-audit.md` §5. The schema now covers every field; no further migration is needed except possibly a likes table (2.2).

1. Replace `src/data/mock-home.ts` (`MOCK_HOME_FEED`) with queries on `series` (+ live episode counts): `planned_episodes`, `released = count(is_published and ready)`, `run_status`, `free_episode_count`, `poster_url`, `like_count`, `tags`, `cast_members`, `published_at`; banners ← `hero_position` 1–5; trending ← `trending_rank`; new releases ← `published_at desc`. Map lowercase `genre`/`language` ids straight to `GenreId`/`LanguageId`.
2. Replace `src/data/mock-for-you.ts` with episode 1 per series: HLS from `stream_uid` (Stream customer code in an env var), `duration_seconds`, `thumbnail_url`; MP4 fallback via Stream downloads.
3. Replace `src/data/mock-episodes.ts` with `episodes.cliffhanger` / `thumbnail_url`.
4. Replace `src/lib/video-source.ts` (`localhost:8090`, reference MP4s) with a `(series_id, position) → stream_uid` lookup; update `PhonePlayer.tsx`, `SeriesDesktop.tsx`, `SeriesPhone.tsx`, `SeriesPlayer.tsx`.
5. Switch the fetch seams: `series-detail.ts`, `home-feed.ts`, `genre-catalogue.ts`, `search-catalogue.ts`, `for-you-feed.ts`, `use-series-saves.ts`, `notifications-store.ts`.
6. `src/data/mock-search.ts` ← `search_suggestions` (ordered by `position`).
7. `src/app/series/[id].tsx` and `src/app/player/[id].tsx` (`sampleSeriesIds()`): list live series ids at build time, or serve web client-side.
8. Viewer data stays separate: `mock-my-list.ts`, `mock-notifications.ts`, Continue watching → `saved_series`, `notifications`, `watch_progress` (5.x §8, still not created).
9. **Data decisions:** the app has 9 series the wireframe seed doesn't (so switching removes them unless they are added in Admin), and the shared ones differ (e.g. CEO's Secret Bride is "completed, 60/60" in the app and "ongoing, 12 of 60" in the seed). Seed or load the other 9, or accept the smaller catalogue.
10. `SAMPLE_EPISODE_PRICE` and `DUMMY_COIN_BALANCE` stay until payments exist; `DEFAULT_FREE_EPISODES` becomes a fallback only.
11. Seeded posters are fake `demo.invalid` URLs: treat as "no poster" in the app until R2 exists.
12. Put the generated types at `src/types/database.ts` in the app (same MCP command), and gate the app's anonymous users in any new RLS policy as needed.

## 11. Follow-up tasks

1. Finish the browser checks in §5 once the seed has run.
2. Compare the UI with wireframe p.1 and p.5 visually (the PDF was not visible to me).
3. Series editor (`/series/:id`, `/series/new`), episode upload with Stream and posters with R2 (feature 2).
4. Support tickets page (feature 4; the badge already works).
5. Fix the 15 root typecheck errors (`tabIndex` on `Text`), present on `main`.
6. Code-split the admin bundle if it grows (533 kB now).
7. Enable leaked-password protection only if passwords are ever added.

## 12. How to run

| Command (in `/admin`) | Purpose |
| --- | --- |
| `npm install` | Install |
| `npm run dev` | `http://localhost:5173` (needs `.env.local`) |
| `npm run lint` · `npm run typecheck` · `npm run build` · `npx vitest run` | Checks |

---

## Summary

✅ **What was built**
- The OnStar Admin web app: Google sign-in with an admin allowlist, the left nav with a live Support tickets badge, the Coming soon page, placeholders for the series editor, and the Series list (search, filters, sort, status/episode/free/hero/updated columns, empty, error and no-match states) fed only by Supabase.
- The Stream/R2-ready schema, the `admin_series_overview` view, admin RLS and the hardened `is_admin()`, applied to OnStar-Staging with advisor fixes; a removable demo seed for the 7 wireframe series.
- 30 unit tests (sub-lines, IST dates around midnight, sorting and filtering); lint, typecheck and build pass; the Expo app is untouched.

⚠️ **Assumptions made**
- The wireframe PDF was not visible to me; I built from your table and rules.
- Monsoon Hearts has 7 episodes; fake `demo.invalid` posters; search suggestions in a small table.

🔲 **Follow-up tasks**
- Run the seed, add the redirect URL, sign in and finish the checks in §5.
- Cloudflare set-up (§8), then feature 2; `feat/catalogue-live-data` (§10).
