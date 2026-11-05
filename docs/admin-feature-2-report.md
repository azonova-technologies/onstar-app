# OnStar Admin — Feature 2: Series editor — Implementation Report

**Date:** 2026-11-05 · **Branch:** `feat/admin-series-editor`, cut from `origin/main` (`51874cc`, Feature 1 squash-merged as #19; local `main` was one commit behind). **Not committed, not pushed.**
**Supabase:** OnStar-Staging (`nhaorkhjgwvophvqebsn`). Migration and both Edge Functions **are applied/deployed**.
**Status:** Built and statically verified. **Not done:** live Cloudflare upload/playback (Stream and R2 are not enabled on the account, see §7) and every check that needs your Google sign-in (§5).

## 1. Inputs and base-branch check

| Item | Finding |
| --- | --- |
| Feature 1 | Merged into `origin/main` as a squash (#19). `feat/admin-series-list` is therefore not an ancestor of `main`; I cut from `origin/main` |
| Demo seed | **Already run**: 7 series, 60 episodes, 3 feedback, 1 admin. Empty state is covered by unit tests and by the cleanup script, not by a browser run |
| Wireframe PDF | Read as text (pdftotext), not visually. Layout follows the extracted labels and your brief |
| Cloudflare MCP | Two accounts connected. R2 call returns "enable R2 in the dashboard" on **both**; there is no MCP tool for Stream, CORS or tokens. Account chosen by you: `Onstar.tv.app@gmail.com` |
| Your answers | "App shows EP 1–N" = computed caption; Cloudflare account = Onstar.tv.app; CORS = localhost only for now |

## 2. What was built

**Database** (`20261105132414_admin_series_editor`, applied; repo file renamed to the applied version):
- `reorder_episodes(series_id, ids[])`, SECURITY INVOKER, one transaction. Needed because `(series_id, position)` is UNIQUE and not deferrable, so a swap fails row by row. Tested in a rolled-back block.
- Delete guards in RLS: a **live series** and a **published episode** cannot be deleted (also enforced server side, not only in the UI).
- `episodes_publish_guard` trigger: an episode can only become published when `video_status = 'ready'`.
- `fail_stuck_uploads()` (service role only) plus a `pg_cron` job every 10 min: uploads still `uploading` after 2 h become `failed` with a reason. The UI also treats them as failed immediately (pure function), so the table is right between sweeps.
- **RLS sufficiency:** admin CRUD from Feature 1 covers all editor writes. Edge Functions use the service role, which bypasses RLS, so no extra policy was needed for their writes to `episodes`.

**Edge Functions** (deployed to OnStar-Staging):
- `admin-uploads` (verify_jwt on, plus `is_admin()` inside): `kind: video` asks Stream for a direct-upload URL (max 300 s, 2 h expiry), stores `stream_uid` + `uploading` on the episode, returns the one-time URL; `kind: poster` returns a 10-minute SigV4 presigned R2 PUT and the public URL. Inputs validated by `upload-rules.ts`.
- `stream-webhook` (verify_jwt off; HMAC `Webhook-Signature` with a 5-minute freshness window): sets `video_status`, `duration_seconds`, `thumbnail_url` by `stream_uid`. A video that processes but is over 5 min or not vertical is marked **failed** with the reason + fix sentence from p.5 #11 (client checks can be bypassed).
- Smoke tests: no-JWT call to `admin-uploads` → 401; unsigned call to the webhook → 500 "not configured" (secret not set yet, as expected).

**Admin app** (`admin/src/features/series-editor/`): `/series/:id` and `/series/new` render one page (`SeriesEditorRoute`, remounted per id). Placeholder removed.
- Episode table: #, Title, Video pill (Ready / Processing / Failed + Retry / Uploading NN%), Access (from the series free count), In app (Live / Draft / Held back + "Waits for EP N"), ↑ ↓ and drag reorder, Edit, row menu (Live: Replace video, Preview, Unpublish, Delete disabled "unpublish first"; Draft: Retry upload (only when failed), Replace video, Delete draft). Rows are `<li>`.
- Add-episode drop zone (one MP4/MOV at a time) and the same zone as the empty state (#9); client checks (type, ≤200 MB, 9:16, ≤5 min read from the video element) run **before** an upload URL is requested.
- Episode panel: title, cliffhanger, video state with reason/fix, derived Access readout with Change (opens the series form), Save draft / Publish episode (disabled until Ready and titled); a live episode shows Save changes.
- Series details form: poster drop zone → R2, all fields, free stepper (single source of truth), banner position + trending rank, unsaved dot, Save / Cancel. Creating a new series generates a slug id and redirects to its editor.
- Publish bar with checklist (Poster, Hook & synopsis, Genre & language, EP 1 ready) and held-back warning; Delete series dialog with typed title, blocked while live (#13); load error with Try again (#10); stat cards.
- Data: TanStack Query, 30 s stale + refetch on focus; plus a **5 s poll only while an episode is uploading/processing** (webhook results arrive without a realtime publication). Upload % is held in memory for uploads started in this tab.

**Rules** live in `editor-rules.ts` (logic) and `lib/format.ts` (strings), both tested; components only render them. `series-rules.ts` was left alone (it is list-specific); the held-back and checklist functions are in the new `editor-rules.ts`, same split.

## 3. Decisions

| # | Decision |
| --- | --- |
| A | "App shows EP 1–N" is computed: the unbroken run from EP 1 of episodes that are published and ready (answered) |
| B | Held back = a ready episode after the first not-ready one, the same rule as the Feature 1 view. Derived, never stored |
| C | Publish series also publishes the ready, still-draft run from EP 1, otherwise a live series could show nothing in the app. **Assumption, not in the wireframe** |
| D | Added **Unpublish series** (the bar shows it when live); needed because live series cannot be deleted |
| E | Retry upload and Replace video both open the file picker: a browser cannot keep the file after a failure |
| F | After deleting an episode the remaining ones are renumbered 1..n so EP numbers stay contiguous |
| G | Replacing the video of a **live** episode asks for confirmation: it leaves the app until the new video is ready (RLS shows only published + ready) |
| H | Banner position conflicts are blocked in the form ("Banner 2 is used by …"); trending rank collisions are not checked |
| I | Poster of a not-yet-saved series is uploaded under a `pending-xxxx` key prefix |
| J | Series form Cancel on an existing series returns to the table without a discard guard (guard was cut in the wireframe changelog) |
| K | Polling (5 s while in flight) instead of Realtime: no publication change needed |
| L | Slug ids for new series (`makeSeriesId`), unique against existing ids |

## 4. Deviations / things the wireframe shows that are not built

- "Uploaded · 52 MB" is not shown (file size is not stored). "Last change" shows the time only, not the admin name (`updated_by` is a UUID with no name lookup yet).
- Preview in app is a disabled button until `VITE_APP_URL` is set; Preview episode needs `VITE_STREAM_CUSTOMER_CODE`.
- Replaced/deleted Stream videos are not deleted from Stream (see follow-ups).
- No Pages URL in CORS or `ADMIN_ALLOWED_ORIGINS` yet (you chose localhost only).

## 5. Verification

| Check | Result |
| --- | --- |
| `npm run lint` (admin) | 0 problems |
| `npm run typecheck` / `npm run build` | 0 errors / OK (575 kB chunk warning, unchanged in kind) |
| `npx vitest run` | **4 files, 80 tests pass** (was 30): held back, access, appShows, publish checklist, row menus, reorder, form validation, id generation, file checks, delete confirm, webhook mapping/signature parsing, upload request validation |
| Reorder function | Reversed a series' episodes in a rolled-back block: correct |
| Advisors | No new findings. Remaining are Feature 1's (anonymous-policy WARNs, `is_admin` executable) and platform-owned `cron.*` tables |
| **Needs your browser + Google sign-in (not run)** | Editor against the seeded series, reorder, row menus, panel save/publish, details form save, new series, delete dialog, error and empty states |
| **Needs Cloudflare enabled (not run)** | Real video upload → Processing → Ready, failed-by-webhook (over 5 min), poster upload, Preview episode |

## 6. Issues found

| Issue | Handling |
| --- | --- |
| R2 not enabled on either Cloudflare account; no MCP tool for Stream, CORS or API tokens | Code and functions are deployed; setup steps below. Stopped there as instructed |
| `(series_id, position)` UNIQUE blocks a plain swap | `reorder_episodes` RPC |
| Shell heredocs failed on large files | Files written with the editor |
| Wireframe seed shows Monsoon Hearts "9 added"; Feature 1's seed has 7 | Left as is (seed data, not this feature) |

## 7. Manual steps for you

1. **Cloudflare dashboard (Onstar.tv.app):** enable **Stream**; enable **R2** (needs a payment method), create bucket `onstar-posters`, turn on the r2.dev public URL, set the CORS rule, create an R2 Object Read & Write token. Create a Stream API token (Stream: Edit). Exact JSON and clicks: `admin/README.md` → "Cloudflare setup for uploads".
2. **Supabase secrets** (I cannot set these with the connector): the list in the README. Tell me when done and I can create the bucket/verify R2 via MCP and run the webhook registration curl.
3. Register the Stream webhook (README step 4) and store the returned secret as `STREAM_WEBHOOK_SECRET`.
4. Sign in at `http://localhost:5173` (`cd admin && npm run dev`) and walk §5's browser list.

## 8. Follow-ups

1. Delete the old Stream video when a video is replaced or an episode/series is deleted (cost/cleanup).
2. Admin display name for "Last change" (`admins.display_name` via `updated_by`).
3. Multi-file concurrent uploads (wireframe stretch goal).
4. Consumer app: honour `is_published` + held-back when it switches to live data (`feat/catalogue-live-data`).
5. Add the Pages URL to R2 CORS and `ADMIN_ALLOWED_ORIGINS`.
6. Root Expo typecheck errors from Feature 1 remain.

## 9. Git

Branch `feat/admin-series-editor` (from `origin/main`). Uncommitted: migration, 2 Edge Functions, `supabase/config.toml`, `admin/` editor, tests, README, this report. Suggested commits: (1) migration + functions, (2) admin editor + tests, (3) docs. Then push and open a PR.
