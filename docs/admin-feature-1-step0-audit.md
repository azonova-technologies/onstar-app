# OnStar Admin — Feature 1 (Series & episodes list): Step 0 audit

**Date:** 2026-11-05 · **Status:** audit only. No code written, no migration applied, nothing committed or pushed.
**Repo state:** `main` at `a81edd8` (6.5 Delete account, #18), clean, in sync with `origin/main`.
**Not seen:** the wireframe PDF attached to the request was not rendered into my context (the file read returned only "PDF file read"). Everything below uses the table in the brief §6/§7. Page 1 and the page 5 states still need a visual check before the UI is built.

---

## 1. Blocking findings (they contradict the brief)

| # | Finding | Impact |
| --- | --- | --- |
| 1 | **`feat/admin-series-list` does not exist.** Not local, not on `origin`, not in the reflog, no stash, no other worktree. `git branch -a` shows only `main` and `origin/main`. `/admin` does not exist on `main` either. | Decision 4 ("continue the branch, replace what is there") has nothing to continue. The keep/fix/replace list is empty: everything is new. I propose cutting `feat/admin-series-list` fresh from `main`. |
| 2 | **The Supabase project already has a partial admin schema, applied yesterday (2026-11-04 19:49 UTC) but not in the repo.** Migrations `admin_catalogue_schema`, `admin_catalogue_seed`, `admin_catalogue_fix_search_path`. It created `admins`, `series`, `episodes`, `is_admin()`, `set_updated_at()`, RLS, and **seeded the 7 series, 60 episodes and your email into `admins` inside a migration** (so the seed is not removable). | The brief assumes a clean slate. §5 needs a reconciliation (renames, below), and the demo seed has to move out of migration history. Needs your approval. |
| 3 | **The only project is `OnStar-Staging`** (`nhaorkhjgwvophvqebsn`, ap-south-1, healthy). There is no production project. | Please confirm this is the OnStar project to use. I only ran read-only queries on it. |
| 4 | **Monsoon Hearts: "9 added: 5 ready, 1 processing, 1 uploading" adds up to 7.** The other 2 episodes have no status that fits (a failed one would add a warning line the wireframe doesn't list). | Decide: 7 added (list reads "5 ready of 7 added"), or 9 added with 2 more `uploading` ("2 uploading"). The live DB currently has 7. |

## 2. Git

- `git status`: clean, `main...origin/main` in sync.
- `git branch -a`: `main`, `remotes/origin/main` only.
- `git log main..feat/admin-series-list`: branch not found.
- **Consumer branches not merged into main: none.** `feat/for-you`, `feat/feedback`, `feat/series-page`, etc. are gone or squash-merged; the last commits are #14–#18 (profile, settings, edit-profile, feedback, delete-account). Nothing to rebase.
- Proposal: `git switch -c feat/admin-series-list` from `main`. No push.

## 3. Existing `/admin` code

None. **Keep: nothing. Fix: nothing. Replace: nothing. Build: everything** (file plan in §7).

## 4. Supabase audit (project `nhaorkhjgwvophvqebsn`)

**Tables (public), rows:** `profiles` 27, `coins` 27, `feedback` 0, `admins` 1, `series` 7, `episodes` 60. There is **no `genres` table** and **no watch-history/saved/notifications table** yet (those are still "§8 pending" in the 5.x reports).

**`series` (as live now):** `id text pk` (slug, e.g. `ceo-secret-bride`), title, hook, synopsis, genre, language, `status` (ongoing|completed), `publish_state` (draft|live|unpublished), planned_episodes, `free_episodes` (default 0), poster_url, `hero_rank` (1–5, partial unique index), tags, `cast_members`, `created_by` text, created_at, updated_at.
**`episodes`:** `id uuid`, series_id (FK, cascade), `episode_number`, `state` (ready|processing|uploading|failed), `access` (free|locked), updated_at; unique(series_id, episode_number).
**`admins`:** email pk, created_at (no `display_name`, no lowercase check). One row: your email.
**`feedback`:** id, user_id (FK auth.users, NOT NULL), created_at, `category` (bug|playback|content|suggestion|other), message, contact_ok, contact_email, app_version, platform, os_version, app_language. **No `status`.** RLS: insert-own only, no admin policy.
**`profiles`:** 6.x columns present (genres, languages, settings, display_name, contact_email, avatar_url). Policies: select/update own. `coins`: RLS on, **no policies** (INFO advisor).

**RLS now:** series/episodes have "Public can read live" (`publish_state = 'live'`; episodes only check the series is live, **not** published + ready), plus admin read and admin ALL (redundant pair). `admins`: admin read only. `storage.objects`: 3 `avatars_*` policies.

**Gaps against brief §5:**
`series`: no `run_status`/`status` naming, `free_episode_count`, `hero_position`, `trending_rank`, `poster_r2_key`, `updated_by`; `cast_members` not `cast`. `episodes`: no `position` name, `title`, `cliffhanger`, `stream_uid`, `video_status` name, `error_reason`, `duration_seconds`, `thumbnail_url`, `is_published`, `published_at`, `upload_started_at`, `created_at`; has an `access` column that duplicates `free_episode_count`. `feedback.status` missing. No `admin_series_overview` view. `updated_at` trigger exists on both tables, but episode changes don't bump the parent series.

**Advisors (security), before any change of mine:**
- WARN `is_admin()` is executable by `anon` (and `authenticated`). It must stay executable by `authenticated` (RLS calls it); revoke from `anon`/`public`.
- WARN `handle_new_user()` and `rls_auto_enable()` executable by `anon`/`authenticated` via `/rest/v1/rpc`. Both are trigger-type helpers: revoke `EXECUTE` from `public`, `anon`, `authenticated`.
- WARN "anonymous access policies" on `admins`, `episodes`, `profiles`, `series`, `storage.objects`. These are the `to authenticated` policies, which anonymous (guest) users also match. Expected for this app (guests use Supabase anonymous sign-in); the admin ones are safe because `is_admin()` checks the email, which guests don't have.
- INFO `coins` has RLS and no policy (no client access; left alone, it is not part of this feature).
- WARN leaked-password protection off: irrelevant (Google-only sign-in); a dashboard toggle, not a migration.
- Performance advisors: not run yet. I'll run them after applying and report.

## 5. Consumer app: mock/static catalogue audit (report only; nothing changed)

16 sample series live in code today; the 7 admin demo series are a subset. Series ids are slugs and are also keys in local storage, URLs (`/series/<id>`) and the sample My List, so **the database must keep text slug ids**.

| File | Fields it uses | Should be served by |
| --- | --- | --- |
| `src/data/mock-home.ts` (`MOCK_HOME_FEED`: 16 series; banners, trending, newReleases, catalogue) | `id, title, genre, language, episodeCount, releasedEpisodeCount, status, hook, synopsis, freeEpisodes, posterUrl, likeCount, tags, cast, isNew, publishedAt` | `series.id, title, genre, language, planned_episodes, released = count(live episodes), run_status, hook, synopsis, free_episode_count, poster_url, like_count*, tags, cast_members, is_new = derived from published_at*, published_at*`. Banners ← `hero_position` (ordered 1–5). Trending ← `trending_rank`. New releases ← `published_at desc`. |
| same file: `continueWatching`, `sampleWatchedAt`, `SAMPLE_EPISODE_SECONDS` | per-viewer progress | viewer data → `watch_progress` (5.2 §8, not created). Not catalogue. |
| `src/data/mock-for-you.ts` (`mockFirstEpisode`, `MOCK_FOR_YOU_SERIES`) | EP1 `hlsUrl`, `mp4Url` (bundled `assets/videos/*.mp4` and a Mux test stream), `durationSeconds`, `posterUrl` | `episodes.stream_uid` (HLS built from the Stream customer code in an env var), `duration_seconds`, `thumbnail_url` for position 1. MP4 fallback = Stream's downloads URL; no extra column. |
| `src/data/mock-episodes.ts` (`MOCK_EPISODE_DETAILS`) | per-episode `cliffhanger`, `thumbnailUrl` | `episodes.cliffhanger`, `episodes.thumbnail_url` |
| `src/data/mock-my-list.ts` (`MOCK_SAVED_SERIES`) | sample saves, `seenReleasedCount` | viewer data → `saved_series` (5.1 §8). Series ids must exist in `series`. |
| `src/data/mock-notifications.ts` | sample rows keyed by series id | viewer data → `notifications` (5.3 §8) |
| `src/data/mock-search.ts` (`MOCK_TRENDING_SEARCHES`) | 5 search terms | **not covered by §5.** Needs a decision: derive from `series.tags`, a tiny table, or keep a constant. |
| `src/lib/video-source.ts` (`episodeVideoUrl`, `videoBaseUrl`, `REFERENCE_VIDEO_FILES`, `localhost:8090`) | `seriesId, episodeNumber` → MP4 URL | `episodes.stream_uid` looked up by `(series_id, position)`. Used by `features/player/PhonePlayer.tsx:198`, `features/series/SeriesDesktop.tsx:176`, `features/series/SeriesPhone.tsx:67`; `SeriesPlayer.tsx:439` shows the base URL in a dev hint. |
| `src/features/series/series-detail.ts`, `home/home-feed.ts`, `genre/genre-catalogue.ts`, `search/search-catalogue.ts`, `for-you/for-you-feed.ts`, `for-you/use-series-saves.ts`, `notifications/notifications-store.ts` | the only importers of the files above (the "fetch" seams) | these are the files to switch to Supabase queries |
| `src/app/series/[id].tsx`, `src/app/player/[id].tsx` | `sampleSeriesIds()` for static-export pages | list of live series ids (build-time query, or switch web to client-side routes) |
| `src/constants/series.ts` | `DEFAULT_FREE_EPISODES = 4` (fallback only), `SAMPLE_EPISODE_PRICE = 60` | free count ← `series.free_episode_count`. Price: payments not built; stays a constant. |
| `src/test-utils/series.ts`, `src/test-support/*` | test fixtures | keep |

**Fields the app needs that §5 does not have (I add them in the migration):**
1. `series.published_at` (Genre "Newest" sort, `isNew`).
2. `series.like_count` (For You heart count, Popular sort). Seed counter until a likes table exists (2.2 was only an idea).
3. **Genre/language values.** The app and `profiles.genres/languages` use lowercase ids (`romance`, `hindi`). The DB currently stores display names (`Romance`, `Hindi`). I normalise to the app's ids; the admin maps them to labels.

**Data differences the consumer switch will make visible** (decide before `feat/catalogue-live-data`): the app has 9 series the wireframe doesn't (`badla-second-wife`, `saas-vs-bahu`, `ghar-wapsi`, `naagins-promise`, `reborn-queen`, `shaadi-ka-jugaad`, `underworld-queen`, `chennai-cold-case`, `peshwas-daughter`), and for the shared ones the numbers differ (e.g. CEO's Secret Bride is "completed, 60/60" in the app, "ongoing, 12 of 60" in the wireframe). Also the app id is `last-maharani`, the existing DB row is `the-last-maharani`. I suggest the seed uses the app's ids.

## 6. Proposed migration (not applied)

Name: `20261105000000_admin_catalogue_v2.sql`. Applied with Supabase MCP `apply_migration` only after your go. `generate_typescript_types` and `get_advisors` follow.

**Reconciliation, needs your approval (the app does not read any of these columns yet):**

| Existing | Becomes |
| --- | --- |
| `series.status` (ongoing/completed) | `series.run_status` |
| `series.publish_state` (draft/live/unpublished) | `series.status` |
| `series.free_episodes` (default 0) | `series.free_episode_count` (default 4) |
| `series.hero_rank` | `series.hero_position` |
| `series.cast_members` | **kept** (see deviation 2) |
| `episodes.episode_number` | `episodes.position` |
| `episodes.state` | `episodes.video_status` |
| `episodes.access` | **dropped**; free = `position <= series.free_episode_count` (one source of truth) |

```sql
-- 20261105000000_admin_catalogue_v2.sql
begin;

-- 1. series: rename, then add ----------------------------------------------------------
alter table public.series rename column status to run_status;
alter table public.series rename column publish_state to status;
alter table public.series rename column free_episodes to free_episode_count;
alter table public.series rename column hero_rank to hero_position;
alter table public.series rename constraint series_status_check to series_run_status_check;
alter table public.series rename constraint series_publish_state_check to series_status_check;
alter index public.series_hero_rank_unique rename to series_hero_position_unique;

alter table public.series alter column free_episode_count set default 4;
alter table public.series
  add column if not exists trending_rank int check (trending_rank is null or trending_rank >= 1),
  add column if not exists poster_r2_key text,
  add column if not exists updated_by uuid references auth.users (id) on delete set null,
  add column if not exists published_at timestamptz,
  add column if not exists like_count int not null default 0 check (like_count >= 0);
alter table public.series add constraint series_free_episode_count_range check (free_episode_count >= 0);
update public.series set genre = lower(genre), language = lower(language);
update public.series set published_at = created_at where status = 'live' and published_at is null;

-- 2. episodes: rename, add, drop access ---------------------------------------------------
alter table public.episodes rename column episode_number to position;
alter table public.episodes rename column state to video_status;
alter table public.episodes rename constraint episodes_series_id_episode_number_key to episodes_series_id_position_key;
alter table public.episodes drop column access;
alter table public.episodes
  add column if not exists title text,
  add column if not exists cliffhanger text,
  add column if not exists stream_uid text,                  -- Cloudflare Stream video id
  add column if not exists error_reason text,
  add column if not exists duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
  add column if not exists thumbnail_url text,
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz,
  add column if not exists upload_started_at timestamptz,
  add column if not exists created_at timestamptz not null default now();
create unique index if not exists episodes_stream_uid_unique on public.episodes (stream_uid) where stream_uid is not null;
create index if not exists episodes_series_position_idx on public.episodes (series_id, position);
update public.episodes set is_published = true, published_at = updated_at where video_status = 'ready';

comment on column public.episodes.video_status is
  'uploading | processing | ready | failed. LATER (not built now): a Cloudflare Stream webhook Edge Function sets video_status, duration_seconds and thumbnail_url by stream_uid. An episode stuck in uploading for more than 2 hours (upload_started_at) is treated as failed.';

-- 3. admins ------------------------------------------------------------------------------
alter table public.admins add column if not exists display_name text;
alter table public.admins add constraint admins_email_lowercase check (email = lower(email));

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins a where a.email = lower((select auth.jwt()) ->> 'email')) $$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4. triggers ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  if tg_table_name = 'series' and (select auth.uid()) is not null then new.updated_by = (select auth.uid()); end if;
  return new;
end $$;

create or replace function public.touch_parent_series()
returns trigger language plpgsql set search_path = '' as $$
begin
  update public.series set updated_at = now() where id = coalesce(new.series_id, old.series_id);
  return null;
end $$;
drop trigger if exists episodes_touch_series on public.episodes;
create trigger episodes_touch_series after insert or update or delete on public.episodes
  for each row execute function public.touch_parent_series();

-- 5. feedback.status (feature 4 uses it) ---------------------------------------------------
alter table public.feedback add column if not exists status text not null default 'new'
  check (status in ('new', 'open', 'resolved'));
create index if not exists feedback_status_idx on public.feedback (status);

-- 6. view: one row per series ---------------------------------------------------------------
create or replace view public.admin_series_overview with (security_invoker = true) as
with ep as (
  select series_id,
    count(*)::int                                                       as added,
    (count(*) filter (where video_status = 'ready'))::int               as ready,
    (count(*) filter (where video_status = 'processing'))::int          as processing,
    (count(*) filter (where video_status = 'uploading'))::int           as uploading,
    (count(*) filter (where video_status = 'failed'))::int              as failed,
    (count(*) filter (where is_published and video_status = 'ready'))::int as live,
    min(position) filter (where video_status <> 'ready')                as first_gap
  from public.episodes group by series_id
), held as (
  select e.series_id, count(*)::int as held_back
  from public.episodes e join ep on ep.series_id = e.series_id
  where e.video_status = 'ready' and e.position > ep.first_gap
  group by e.series_id
), calc as (
  select s.*, coalesce(ep.added,0) added, coalesce(ep.ready,0) ready, coalesce(ep.processing,0) processing,
         coalesce(ep.uploading,0) uploading, coalesce(ep.failed,0) failed, coalesce(ep.live,0) live,
         coalesce(held.held_back,0) held_back,
         coalesce(btrim(s.poster_url), '') = '' as poster_missing
  from public.series s left join ep on ep.series_id = s.id left join held on held.series_id = s.id
)
select id, title, hook, genre, language, run_status, status, planned_episodes, free_episode_count,
       hero_position, trending_rank, tags, poster_url, updated_at,
       live, ready, processing, uploading, failed, added, held_back, poster_missing,
       (failed > 0 or poster_missing or (status = 'draft' and added = 0) or held_back > 0) as needs_attention
from calc;
revoke all on public.admin_series_overview from public, anon;
grant select on public.admin_series_overview to authenticated;

-- 7. RLS ------------------------------------------------------------------------------------
-- series
drop policy if exists "Admins can read all series" on public.series;
drop policy if exists "Admins can write series" on public.series;
drop policy if exists "Public can read live series" on public.series;
create policy series_select_anon on public.series for select to anon using (status = 'live');
create policy series_select_auth on public.series for select to authenticated
  using (status = 'live' or (select public.is_admin()));
create policy series_insert_admin on public.series for insert to authenticated with check ((select public.is_admin()));
create policy series_update_admin on public.series for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy series_delete_admin on public.series for delete to authenticated using ((select public.is_admin()));
-- episodes: only published + ready episodes of live series are public
drop policy if exists "Admins can read all episodes" on public.episodes;
drop policy if exists "Admins can write episodes" on public.episodes;
drop policy if exists "Public can read episodes of live series" on public.episodes;
create policy episodes_select_anon on public.episodes for select to anon
  using (is_published and video_status = 'ready'
         and exists (select 1 from public.series s where s.id = series_id and s.status = 'live'));
create policy episodes_select_auth on public.episodes for select to authenticated
  using ((is_published and video_status = 'ready'
          and exists (select 1 from public.series s where s.id = series_id and s.status = 'live'))
         or (select public.is_admin()));
create policy episodes_insert_admin on public.episodes for insert to authenticated with check ((select public.is_admin()));
create policy episodes_update_admin on public.episodes for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy episodes_delete_admin on public.episodes for delete to authenticated using ((select public.is_admin()));
-- admins: full CRUD for admins (read policy exists; add write)
drop policy if exists "Admins can read admins" on public.admins;
create policy admins_all_admin on public.admins for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- feedback: admins read + update (status only); users stay insert-only
create policy feedback_select_admin on public.feedback for select to authenticated using ((select public.is_admin()));
create policy feedback_update_admin on public.feedback for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke update on public.feedback from authenticated;
grant update (status) on public.feedback to authenticated;
grant select on public.feedback to authenticated;

-- 8. advisor fixes for functions that were exposed through /rest/v1/rpc ---------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

commit;
```

Before applying I will check three things the SQL assumes: the real name of the `episodes` unique constraint, that `feedback` already grants `select`/`update` to `authenticated` (a `revoke`/`grant` is included either way), and that no `profiles`/`handle_new_user` trigger is hurt by the `revoke` (trigger functions run without `EXECUTE` on the caller).

## 7. Seed and file plan

**Seed (separate from migrations):** `supabase/seed/admin_demo_seed.sql` and `admin_demo_seed_cleanup.sql`.
- First step of the seed removes the legacy rows the 2026-11-04 migration inserted (`series.created_by = 'seed'`; episodes cascade), then inserts the 7 series (`created_by` = `'demo-seed'`), their episodes and 3 feedback rows. Cleanup deletes exactly those rows.
- Triggers on `series`/`episodes` are disabled for the seed session so the fixed `updated_at` values stick (today 17:40 IST, yesterday, 28 Oct, 27 Oct, 4 min ago, 2 Nov, 20 Oct), then re-enabled. "Today 17:40" and "4 min ago" are computed from `now()` at seed time, so they age.
- **Feedback rows need a real `auth.users` id** (`feedback.user_id` is a NOT NULL FK). Options: seed 3 fixed-UUID demo users in `auth.users` (removed by cleanup) or attach the rows to your own account. I recommend the demo users.
- **Posters:** the brief wants `poster_url` set for 6 series with no R2 yet. I'd set a clearly fake `https://demo.invalid/posters/<id>.jpg`, `poster_r2_key` null, and only Kolkata Files null. These links will not load; the consumer switch must treat them as "no poster" until R2 exists.
- Run command (not run): paste the seed file in Dashboard → SQL Editor, or `npx supabase@latest db query --linked -f supabase/seed/admin_demo_seed.sql`.

**Files (new branch from `main`):**
```
admin/                      package.json (own, not a workspace), vite/tsconfig/eslint/tailwind/vitest config, .env.example, README.md
admin/src/lib/supabase.ts   admin/src/lib/format.ts (+ format.test.ts)   admin/src/types/database.ts (generated)
admin/src/features/auth/    LoginPage, NoAccess, RouteGuard, useAdminSession, useIsAdmin
admin/src/features/series-list/  SeriesListPage, SeriesTable, SeriesRow, FilterPills, SearchBox, states (Empty/Error/NoMatch), useSeriesOverview, series-rules.ts
admin/src/components/layout/     AdminShell, SideNav (+ live support badge hook), ComingSoonPage, SeriesPlaceholder
supabase/migrations/20261105000000_admin_catalogue_v2.sql   supabase/seed/*.sql
tsconfig.json, eslint.config.js, metro (via app.json/metro config) : exclude admin/
docs/admin-feature-1-report.md
```
The sub-line and needs-attention rules live in `series-rules.ts` and the view only (needs-attention comes from the view's boolean; no component re-derives it).

## 8. Deviations I propose (all need your yes)

1. Keep text slug ids for `series.id` (not UUIDs); fixed UUIDs only for episodes, demo users and feedback rows. The app's URLs, local storage and saved lists key on the slug.
2. Keep `cast_members` instead of renaming to `cast` (`cast` is a reserved word and would need quoting everywhere).
3. Store genre/language as the app's lowercase ids; the admin shows labels.
4. Add `published_at` and `like_count` to `series` (the app needs them).
5. Drop `episodes.access`.
6. Seed `id` for The Last Maharani as `last-maharani` (the app's id).

## 9. Questions for you

1. Is `OnStar-Staging` the project to use, and is `preetham.techconsultant@okvevo.com` the admin email (it is already in `admins`)?
2. OK to cut `feat/admin-series-list` fresh from `main`, since it doesn't exist?
3. OK with the reconciliation in §6 and the six deviations in §8?
4. Monsoon Hearts: 7 added, or 9 added with two more uploading?
5. Feedback seed: demo `auth.users` rows, or your own user id?
6. Poster placeholders: fake `demo.invalid` URLs, or leave all posters null?
7. Search suggestions (`mock-search.ts`) have no table in §5: derive from tags, small table, or keep as a constant?
