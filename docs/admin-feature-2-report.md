# OnStar Admin — Feature 2: Series editor — Implementation Report

**Project:** OnStar Admin (desktop-web internal tool for the OnStar vertical short-drama demo)
**Date:** 2026-11-05
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Sonnet 5.5)
**Repository:** https://github.com/azonova-technologies/onstar-app · **Folder:** `D:\Azonova\code\demo_app\onstar-app`
**Branch:** `feat/admin-series-editor`, cut from `origin/main` at `51874cc` (Feature 1 is squash-merged as #19; local `main` was one commit behind). **Three local commits, not pushed** (§9)
**Supabase project:** `OnStar-Staging` (`nhaorkhjgwvophvqebsn`). The migration and both Edge Functions **are applied / deployed** there.
**Status:** **Code complete and statically verified; Cloudflare-dependent parts are pending.** Admin `lint`, `typecheck`, `build` and `vitest` (80 tests) pass. **Not done:** real video upload and playback (Stream), poster upload (R2), the Stream webhook round trip, and every browser check that needs Google sign-in (§5, §7). Stream and R2 are not yet enabled on the Cloudflare account (payment details needed); this is the one blocker.

Decision letters restart at **A for this feature**. A–C are answers you gave; the rest are mine.

---

## 1. Done and pending at a glance

| Area | Done | Pending |
| --- | --- | --- |
| Database | Migration applied: atomic reorder, delete and publish guards, stuck-upload sweep (pg_cron) | – |
| `admin-uploads` function | Written, tested (pure rules), **deployed**; rejects calls without a JWT (401) | Secrets not set, so it cannot yet call Stream or R2 |
| `stream-webhook` function | Written, tested (signature + event mapping), **deployed** | `STREAM_WEBHOOK_SECRET` not set; webhook not registered with Stream |
| Series editor UI | All screens and states built (episode table, add / edit episode, details form, publish bar, delete dialog, empty / error / failed states) | Not walked in a browser with real data (needs Google sign-in) |
| Rules and tests | Business rules in tested pure files; 80 tests pass (50 new) | – |
| Cloudflare Stream | Code path built | **Enable Stream, create the API token, register the webhook; test a real upload through to Ready** |
| Cloudflare R2 | Code path built (presigned PUT) | **Enable R2, create bucket `onstar-posters`, public r2.dev URL, CORS, R2 token; test a real poster upload** |
| Git / GitHub | 3 local commits | Push, open PR, merge |

## 2. Inputs

| Source | What it contributed |
| --- | --- |
| Your brief "Feature 2: Series editor" | Part A Cloudflare setup, Part B UI, Part C conventions, the report request |
| `docs/OnStar_Admin_Demo_Wireframe.pdf` | Read as extracted text (not visually): p.2 editor, p.3 add / edit episode, p.5 states #9, #10, #11, #13 |
| `docs/admin-feature-1-report.md` | Report format, Feature 1 schema, `format.ts` and `series-rules.ts` split, RLS and `is_admin()` |
| `docs/feature-1.2-onboarding-report.md` | Report structure used here |
| Supabase MCP | `list_migrations`, `apply_migration`, `execute_sql`, `deploy_edge_function`, `list_edge_functions`, `get_advisors`, `generate_typescript_types` |
| Cloudflare MCP | `r2_buckets_list` only. It returned "enable R2 in the dashboard" for **both** accounts. There is no MCP tool for Stream, CORS or API tokens |
| Cloudflare docs | Stream direct upload (`maxDurationSeconds`), webhook `Webhook-Signature` (HMAC-SHA256 of `time.body`), R2 SigV4 presigned PUT |
| Your answers | **A:** "App shows EP 1–N" = a computed caption; **B:** Cloudflare account = `Onstar.tv.app@gmail.com`; **C:** CORS = `http://localhost:5173` only for now |

**Base-branch check:** Feature 1 was squash-merged (#19), so `feat/admin-series-list` is not an ancestor of `main`; the branch was cut from `origin/main`. The demo seed had **already been run** (7 series, 60 episodes, 3 feedback rows, 1 admin).

## 3. What was built

### Database (`supabase/migrations/20261105132414_admin_series_editor.sql`, applied as `admin_series_editor`)

- **`reorder_episodes(p_series_id text, p_episode_ids uuid[])`**, SECURITY INVOKER, granted to `authenticated`. One transaction: positions move up by 100000, then are set to 1..n. Needed because `UNIQUE(series_id, position)` is not deferrable, so a plain swap fails row by row. Tested in a rolled-back block (a series reversed correctly).
- **Delete guards (RLS):** `series_delete_admin` (`is_admin() and status <> 'live'`) and `episodes_delete_admin` (`is_admin() and not is_published`). A live series and a published episode cannot be deleted, **on the server, not only in the UI**.
- **Publish guard:** trigger `episodes_publish_guard`: an episode can only become published when `video_status = 'ready'`; it sets `published_at`.
- **Stuck uploads:** `fail_stuck_uploads()` (SECURITY DEFINER, `service_role` only) plus `pg_cron` job `fail-stuck-uploads` every 10 minutes: uploads still `uploading` after 2 hours become `failed` with a reason. The UI also treats them as failed at once (pure function), so the table is right between sweeps.
- **RLS sufficiency:** Feature 1's admin CRUD on `series` and `episodes` covers every editor write. Edge Functions use the service role, which bypasses RLS, so no extra policy was needed for their writes to `episodes`.

### Edge Functions (deployed to OnStar-Staging)

| Function | JWT | Behaviour |
| --- | --- | --- |
| **`admin-uploads`** (`index.ts`, `upload-rules.ts`) | verify_jwt **on**, plus `rpc('is_admin')` inside | `kind: 'video'`: asks Stream for a direct-upload URL (`maxDurationSeconds` 300, 2 h expiry), stores `stream_uid`, `uploading` and `upload_started_at` on the episode with the service role, returns `{ uploadUrl, uid }`. `kind: 'poster'`: returns a 10-minute SigV4 presigned R2 PUT (`aws4fetch`) as `{ uploadUrl, publicUrl, key }`. Inputs validated by `parseUploadRequest`; keys by `posterKey` / `publicUrlFor`. CORS from `ADMIN_ALLOWED_ORIGINS` (default `http://localhost:5173`) |
| **`stream-webhook`** (`index.ts`, `webhook-logic.ts`) | verify_jwt **off** (Stream cannot send one) | Checks `Webhook-Signature: time=…,sig1=…` (HMAC-SHA256 of `${time}.${body}`, 5-minute tolerance) with `STREAM_WEBHOOK_SECRET`. `mapStreamEvent`: ready → `video_status`, `duration_seconds`, `thumbnail_url`; error state → failed; **over 300 s** → failed with "The video is 6:12 long. Episodes can be up to 5 min. Trim it and upload again."; **landscape** → failed. Server-side checks matter because client checks can be bypassed |

`supabase/config.toml` has `[functions.admin-uploads] verify_jwt = true` and `[functions.stream-webhook] verify_jwt = false`.

**Smoke tests run:** `admin-uploads` without a JWT → **401**; `stream-webhook` unsigned → **500 "not configured"** (the secret is not set yet, as expected).

### Admin app (`admin/src/features/series-editor/`)

- **Routes:** `series/new` and `series/:id` both render `SeriesEditorRoute` (keyed by id, so switching series remounts). The Feature 1 placeholder `SeriesPlaceholder.tsx` is deleted.
- **Episode table** (`EpisodeTable.tsx`): columns #, Title, **Video** pill (Ready · Processing · Failed + Retry · Uploading NN%), **Access** (from the series' `free_episode_count`), **In app** (Live · Draft · Held back + "Waits for EP N"). ↑ ↓ buttons and drag to reorder (one `reorder_episodes` call). Edit button and a row menu: **Live:** Replace video, Preview, Unpublish, Delete (disabled, "unpublish first"); **Draft:** Retry upload (only when failed), Replace video, Delete draft. Rows are `<li>`.
- **Add-episode drop zone** (`DropZone.tsx`): one file at a time, MP4 or MOV. Client checks run **before** any upload URL is requested: type, size (≤ 200 MB), 9:16 and ≤ 5 min read from a `<video>` element. The same zone is the empty state (#9).
- **Episode panel** (`EpisodePanel.tsx`): title, cliffhanger, video state with reason + fix (#11), the derived Access readout with **Change** (opens the series form), **Save draft** / **Publish episode** (disabled until the video is Ready and the episode has a title); a live episode shows **Save changes**.
- **Series details form** (`SeriesDetailsForm.tsx`): poster drop zone → R2, all series fields, the free-episode stepper (**single source of truth** for Access), banner position and trending rank, an unsaved-changes dot, Save / Cancel. A new series gets a slug id and redirects to its editor.
- **Publish bar** (`PublishBar.tsx`): checklist (Poster, Hook and synopsis, Genre and language, EP 1 ready) from a pure function, plus the held-back warning. **Publish series** is disabled until the checklist passes; **Unpublish series** shows when live.
- **Delete series dialog** (`DeleteSeriesDialog.tsx`, #13): typed-title confirmation; the whole dialog is blocked ("Unpublish it first") while the series is live.
- **Other states:** load error with **Try again** (#10), stat cards (videos ready, needs attention, "App shows EP 1–N").
- **Data** (`use-series-editor.ts`, `series-api.ts`): TanStack Query, 30 s stale, refetch on focus. `useEpisodes` also polls every **5 s only while an episode is uploading or processing**, so webhook results appear without a Realtime publication. Upload percentage is kept in memory (`upload-flow.ts`, zustand `useUploadProgress`) for uploads started in this tab.

### Rules and strings

- **`editor-rules.ts`** (all business logic, pure and tested): `toEditorEpisode`, `effectiveVideoStatus`, `accessFor`, `inAppState`, `appShowsCount`, `episodesToPublishWithSeries`, `episodeCounts`, `rowMenu`, `moveEpisode`, `moveEpisodeTo`, `publishChecklist`, `validateSeriesForm`, `isDirty`, `parseList`, `makeSeriesId`, `checkPosterFile`, `checkVideoFile`, `checkVideoMeta`, `canDeleteSeries`, `deleteConfirmMatches`, `nextPosition`.
- **`lib/format.ts`** (strings): added `formatBytes`, `formatClock`, `formatDuration`, `videoPillLabel`, `videosReadyLine`, `needsAttentionLine`, `appShowsLine`, `accessReadout`, `epLabel`.
- **`series-rules.ts`** (Feature 1, list-specific) was left alone.
- **Derived, never stored:** *held back* = a ready episode that comes after the first not-ready one; *access* = from the series' free count; *App shows EP 1–N* = the unbroken run from EP 1 of episodes that are published **and** ready; a stuck upload over 2 hours counts as failed.

### Other files

| File | Purpose |
| --- | --- |
| `admin/src/lib/uploads.ts` | Calls `admin-uploads`, XHR upload with progress, `readVideoMeta` |
| `admin/src/lib/edge-functions.test.ts` | 14 tests importing the Edge Functions' pure files (`upload-rules.ts`, `webhook-logic.ts`) |
| `admin/src/types/database.ts` | Added `fail_stuck_uploads` and `reorder_episodes` function types |
| `admin/src/vite-env.d.ts`, `admin/.env.example` | Optional **public** `VITE_STREAM_CUSTOMER_CODE` and `VITE_APP_URL` (no secrets) |
| `admin/README.md` | New "Cloudflare setup for uploads" section: clicks, R2 CORS JSON, secret names, webhook registration command |

### File map

| File | Purpose |
| --- | --- |
| `supabase/migrations/20261105132414_admin_series_editor.sql` | **New.** Migration above |
| `supabase/functions/admin-uploads/{index.ts, upload-rules.ts}` | **New.** Upload URL function and its pure rules |
| `supabase/functions/stream-webhook/{index.ts, webhook-logic.ts}` | **New.** Webhook and its pure mapping |
| `supabase/config.toml` | **Shared:** two `verify_jwt` entries |
| `admin/src/features/series-editor/{SeriesEditorPage, EpisodeTable, EpisodePanel, DropZone, PublishBar, DeleteSeriesDialog, SeriesDetailsForm}.tsx` | **New.** UI |
| `admin/src/features/series-editor/{editor-rules.ts, editor-rules.test.ts, series-api.ts, upload-flow.ts, use-series-editor.ts}` | **New.** Rules (33 tests), Supabase calls, upload flow, queries |
| `admin/src/lib/{uploads.ts, edge-functions.test.ts}` | **New.** |
| `admin/src/lib/{format.ts, format.test.ts}` | **Shared:** new string helpers and tests |
| `admin/src/App.tsx` | **Shared:** two routes → `SeriesEditorRoute` |
| `admin/src/components/layout/SeriesPlaceholder.tsx` | **Deleted** |
| `docs/admin-feature-2-report.md`, `docs/OnStar_Admin_Demo_Wireframe.pdf` | This report; the wireframe |

## 4. Layout and accessibility

Desktop only, black-and-white wireframe styling (as Feature 1): status pills (Live filled, Draft dashed, Ready / Processing / Failed), warnings in amber and red. Episode rows are `<li>` in a `<ul>`; the publish checklist items are `<li>` with a screen-reader "done" / "missing" suffix; the free-episode stepper and the filter-style buttons use `aria-pressed` where they are toggles; the delete dialog is `role="dialog"` with `aria-modal`, focuses its input (or Close when blocked) and names itself by its heading; errors use `role="alert"`. **Not audited** with a screen reader or on other widths.

## 5. Verification

| Check | Result |
| --- | --- |
| `npm run lint` (admin) | 0 problems |
| `npm run typecheck` (admin) | 0 errors |
| `npm run build` (admin) | OK (one 575 kB chunk warning) |
| `npx vitest run` (admin) | **4 files, 80 tests pass** (30 before, **50 new**): `editor-rules` 33, Edge Function pure files 14, `format` +3, `series-rules` 7 unchanged. Covers held back, access, App-shows, checklist, row menus, reorder, form validation, id generation, file checks, delete confirm, webhook mapping and signature parsing, upload request validation |
| Re-run after the three commits | Same result (lint, typecheck, 80 tests) |
| Reorder function | Reversed a series' episodes in a rolled-back block: correct |
| Supabase advisors | No new findings. Remaining are Feature 1's (anonymous-policy WARNs, `is_admin` executable) and platform-owned `cron.*` tables |
| Edge Function smoke tests | No JWT → 401; unsigned webhook → 500 "not configured" |

| **Not run** | **Reason** |
| --- | --- |
| Editor against the seeded series in a browser: reorder, row menus, panel save / publish, details form save, new series, delete dialog, error and empty states | Needs your Google sign-in |
| Real video upload → Processing → Ready; a failed-by-webhook case (over 5 min); Preview episode | Stream not enabled |
| Poster upload to R2 | R2 not enabled |
| Wireframe comparison | The PDF was read as text, not visually |
| Dark mode, other widths, screen reader | Out of scope for this admin tool so far |

## 6. Decisions

| # | Decision |
| --- | --- |
| **A** | **You chose:** "App shows EP 1–N" is a computed caption: the unbroken published + ready run from EP 1 |
| **B** | **You chose:** Cloudflare account `Onstar.tv.app@gmail.com` |
| **C** | **You chose:** CORS and `ADMIN_ALLOWED_ORIGINS` = `http://localhost:5173` only; no Pages URL yet |
| D | Held back = a ready episode after the first not-ready one (same rule as the Feature 1 view). Derived, never stored |
| E | **Publish series** also publishes the ready, still-draft run from EP 1, so a live series is never empty in the app. **Assumption, not in the wireframe** |
| F | Added **Unpublish series** (shown when live), because live series cannot be deleted |
| G | **Retry upload** and **Replace video** both open the file picker: a browser cannot keep the file after a failure |
| H | After deleting an episode the rest are renumbered 1..n so EP numbers stay contiguous |
| I | Replacing the video of a **live** episode asks for confirmation: it leaves the app until the new video is ready (RLS shows only published + ready) |
| J | A banner position already used by another series is blocked in the form ("Banner 2 is used by …"); trending-rank collisions are not checked |
| K | A poster for a not-yet-saved series is uploaded under a `pending-xxxx` key prefix |
| L | Series-form Cancel on an existing series returns to the table without a discard guard (cut in the wireframe changelog) |
| M | 5 s polling while a video is in flight, instead of Realtime: no publication change needed |
| N | New series get slug ids (`makeSeriesId`), unique against existing ids |
| O | The Stream and R2 secrets live only in Supabase Edge Function secrets, never in `VITE_` variables; the browser gets only one-time upload URLs |

## 7. Pending work and manual steps

**Blocker:** Stream and R2 are not enabled on `Onstar.tv.app@gmail.com`'s Cloudflare account (both need a payment method; planned for 2026-11-06). The Cloudflare connector cannot enable them, create tokens, set CORS, or set Supabase secrets, so these are manual.

| # | Step | Who |
| --- | --- | --- |
| 1 | Cloudflare dashboard → enable **Stream** and **R2** (add payment details) | You |
| 2 | R2: create bucket `onstar-posters`, turn on the public **r2.dev** URL, add the **CORS** rule (JSON in `admin/README.md`), create an **R2 Object Read & Write** token | You |
| 3 | Create a **Stream** API token (Stream: Edit); note the account id and the Stream customer code | You |
| 4 | Supabase → Edge Functions → Secrets: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL`, `ADMIN_ALLOWED_ORIGINS` | You |
| 5 | Register the Stream webhook (command in `admin/README.md`) and store the returned secret as `STREAM_WEBHOOK_SECRET` | You, then Claude can run the registration command on request |
| 6 | Verify the bucket over the Cloudflare connector | Claude |
| 7 | Real upload: one valid vertical clip through Uploading → Processing → Ready; one video over 5 minutes to see Failed with the reason and fix | You + Claude |
| 8 | Poster upload: pick a poster in the details form, save, confirm the public URL loads | You |
| 9 | Optional: `VITE_STREAM_CUSTOMER_CODE` (enables **Preview episode**) and `VITE_APP_URL` (enables **Preview in app**) in `admin/.env.local` | You |
| 10 | Browser walkthrough (§5, first "Not run" row) with Google sign-in: `cd admin && npm run dev`, then sign in at `http://localhost:5173`. Reorder, publish and delete write to **staging**, so use a throwaway series | You |

## 8. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| `UNIQUE(series_id, position)` blocks a plain swap | Atomic `reorder_episodes` RPC |
| R2 listing returns 403 "enable R2 in the dashboard" on both Cloudflare accounts | Not fixable in code. Setup steps written; stopped as you asked |
| Large shell heredocs failed ("unexpected EOF") | Files written with the editor instead |
| ESLint: floating promises on `navigate(...)` | `void navigate(...)` |
| ESLint: `any` from `FunctionsHttpError.context` and from `functions.invoke` | Cast `(error.context as Response)`; `const error: unknown = result.error` |
| Stray `formatBytes(0)` line in `EpisodePanel` (file size is not stored) | Removed |
| Dialog focus via one ref cast to two element types | Split into `inputRef` and `closeRef` |
| Applied migration version (`20261105132414`) differed from the repo filename | Repo file renamed to the applied version |

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `origin/main` at `51874cc` → branch `feat/admin-series-editor` |
| Commits (local, **not pushed**) | `b4a74fd` feat(supabase): backend (reorder RPC, guards, functions) · `d69af62` feat(admin): series editor + tests · `374dccd` docs |
| This report | Rewritten after the docs commit, so it shows as **modified** until committed |
| Push | `git push -u origin feat/admin-series-editor` |
| Pull request | `gh pr create --base main --title "Feat/admin series editor" --body-file docs/admin-feature-2-report.md`, or https://github.com/azonova-technologies/onstar-app/pull/new/feat/admin-series-editor. Suggest a first line in the description: "Cloudflare setup pending, see `admin/README.md`" |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/admin-series-editor` |

## 10. Follow-up tasks

1. **Cloudflare setup and live tests** (§7): the only blocker for upload and playback.
2. **Browser walkthrough** with Google sign-in (§7 step 10).
3. **Delete the old Stream video** when a video is replaced or an episode / series is deleted (cost and clean-up); not built.
4. **Admin display name** for "Last change": it shows the time only (`updated_by` is a UUID; `admins.display_name` is not read yet).
5. **"Uploaded · 52 MB"** from the wireframe is not shown: file size is not stored.
6. **Multi-file concurrent uploads** (wireframe stretch goal).
7. **Pages URL** in R2 CORS and `ADMIN_ALLOWED_ORIGINS` once the admin is hosted.
8. **Consumer app** (`feat/catalogue-live-data`): honour `is_published` and the held-back rule when it switches to live data (Feature 1 report §10).
9. **Code-split** the admin bundle (575 kB now).
10. **Root Expo typecheck errors** from Feature 1 remain (15 `tabIndex` errors on `main`).
11. Compare the UI with the wireframe visually (the PDF was read as text).

## 11. How to run

| Command (in `/admin`) | Purpose |
| --- | --- |
| `npm install` | Install |
| `npm run dev` | `http://localhost:5173` (needs `admin/.env.local` with `VITE_SUPABASE_URL` and the publishable key, as Feature 1) |
| `npm run lint` · `npm run typecheck` · `npm run build` · `npx vitest run` | Checks |

**Reach the screen:** Series list → **Open** on a row (or **+ New series**) → `/series/:id`.

**See each state:**
- **Table, pills, held back, access:** open a seeded series (e.g. Monsoon Hearts: ready, processing and uploading episodes).
- **Reorder, publish, delete, details save:** work now, against staging.
- **Empty (#9):** a new series with no episodes.
- **Load error (#10):** break `VITE_SUPABASE_URL`, reload.
- **Video failed (#11), video upload, poster upload:** need the Cloudflare setup (§7).
- **Typed-confirm delete (#13):** series menu → Delete; blocked while the series is live.

---

## Summary

✅ **What was built and deployed**
- **Database (applied to staging):** atomic reorder, server-side delete and publish guards, and a 10-minute sweep that fails uploads stuck for over 2 hours.
- **Two Edge Functions (deployed):** `admin-uploads` (issues the Stream upload URL and the R2 poster URL, admins only) and `stream-webhook` (verifies Stream's signature, updates video status, duration and thumbnail, and fails videos over 5 minutes or not vertical).
- **The series editor** replacing the placeholder: episode table with Video / Access / In-app columns, reorder, row menus, drop-zone upload with client checks, episode panel, series details form with free-episode stepper, publish checklist bar, typed-confirm delete, and the empty, error and failed-video states.
- **80 unit tests** (50 new); lint, typecheck and build pass; three local commits.

⚠️ **Assumptions made**
- "App shows EP 1–N" is a computed caption (your answer); held back and Access are always derived, never stored.
- Publish series also publishes the ready, still-draft run from EP 1; an Unpublish series button was added.
- Polling every 5 s while a video is in flight, instead of Realtime.
- CORS allows `localhost:5173` only.

🔲 **Pending**
- **Cloudflare:** enable Stream and R2 (payment details), create the bucket and tokens, set the Supabase secrets, register the webhook. Until then no video or poster can be uploaded, and nothing moves a video from Processing to Ready.
- **Tests after that:** real upload to Ready, an over-5-minute failure, a poster upload, and the browser walkthrough with Google sign-in.
- Push the branch, open the PR, merge.
- Smaller follow-ups: delete replaced Stream videos, admin name in "Last change", the consumer app's switch to live data.
