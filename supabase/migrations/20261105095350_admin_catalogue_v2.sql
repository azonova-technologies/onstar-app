-- OnStar Admin feature 1: catalogue schema v2 (Stream/R2-ready), admin RLS, overview view.
-- Reconciles the tables created by 20261104194946_admin_catalogue_schema (renames, no data loss).
-- The consumer app does not read series/episodes yet (it still uses src/data/mock-*.ts).

begin;

-- 1. series: rename to the spec's names, then add columns ---------------------------------
alter table public.series rename column status to run_status;            -- ongoing | completed
alter table public.series rename column publish_state to status;         -- live | draft | unpublished
alter table public.series rename column free_episodes to free_episode_count;
alter table public.series rename column hero_rank to hero_position;
alter table public.series rename constraint series_status_check to series_run_status_check;
alter table public.series rename constraint series_publish_state_check to series_status_check;
alter table public.series rename constraint series_free_episodes_check to series_free_episode_count_check;
alter table public.series rename constraint series_hero_rank_check to series_hero_position_check;
alter index public.series_hero_rank_unique rename to series_hero_position_unique;
-- cast_members is kept on purpose: "cast" is a reserved word in Postgres.

alter table public.series alter column free_episode_count set default 4;
alter table public.series
  add column if not exists trending_rank int check (trending_rank is null or trending_rank >= 1),
  add column if not exists poster_r2_key text,
  add column if not exists updated_by uuid references auth.users (id) on delete set null,
  add column if not exists published_at timestamptz,
  add column if not exists like_count int not null default 0 check (like_count >= 0);

-- The app (profiles.genres / languages, src/types/taste-picker.ts) uses lowercase ids.
update public.series set genre = lower(genre), language = lower(language);
update public.series set published_at = created_at where status = 'live' and published_at is null;

-- 2. episodes: rename, add Stream-ready columns, drop access -----------------------------
alter table public.episodes rename column episode_number to position;
alter table public.episodes rename column state to video_status;
alter table public.episodes rename constraint episodes_episode_number_check to episodes_position_check;
alter table public.episodes rename constraint episodes_state_check to episodes_video_status_check;
alter table public.episodes rename constraint episodes_series_id_episode_number_key to episodes_series_id_position_key;
-- Free access is derived: position <= series.free_episode_count (single source of truth).
alter table public.episodes drop column access;

alter table public.episodes
  add column if not exists title text,
  add column if not exists cliffhanger text,
  add column if not exists stream_uid text,
  add column if not exists error_reason text,
  add column if not exists duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
  add column if not exists thumbnail_url text,
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz,
  add column if not exists upload_started_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

create unique index if not exists episodes_stream_uid_unique on public.episodes (stream_uid) where stream_uid is not null;

update public.episodes set is_published = true, published_at = updated_at where video_status = 'ready' and not is_published;

comment on column public.episodes.stream_uid is 'Cloudflare Stream video id (nullable until an upload exists).';
comment on column public.episodes.video_status is
  'uploading | processing | ready | failed. LATER (not built in this feature): a Cloudflare Stream webhook Edge Function sets video_status, duration_seconds and thumbnail_url by stream_uid. An episode stuck in uploading for more than 2 hours (upload_started_at) is treated as failed.';

-- 3. admins ----------------------------------------------------------------------------------
alter table public.admins add column if not exists display_name text;
alter table public.admins add constraint admins_email_lowercase check (email = lower(email));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.email = lower((select auth.jwt()) ->> 'email')
  );
$$;
-- RLS calls it as the signed-in user, so `authenticated` keeps EXECUTE; `anon` does not.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4. triggers --------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  if tg_table_name = 'series' and (select auth.uid()) is not null then
    new.updated_by = (select auth.uid());
  end if;
  return new;
end;
$$;

-- Any episode change bumps the parent series' updated_at.
create or replace function public.touch_parent_series()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.series set updated_at = now() where id = coalesce(new.series_id, old.series_id);
  return null;
end;
$$;
drop trigger if exists episodes_touch_series on public.episodes;
create trigger episodes_touch_series
  after insert or update or delete on public.episodes
  for each row execute function public.touch_parent_series();

-- 5. feedback.status (the Support tickets badge and feature 4 use it) -------------------------
alter table public.feedback add column if not exists status text not null default 'new'
  check (status in ('new', 'open', 'resolved'));
create index if not exists feedback_status_idx on public.feedback (status);

-- 6. search suggestions (replaces MOCK_TRENDING_SEARCHES in the app, later) -------------------
create table if not exists public.search_suggestions (
  term text primary key check (term = lower(btrim(term)) and char_length(term) between 1 and 40),
  position int not null unique check (position >= 1),
  created_at timestamptz not null default now()
);
alter table public.search_suggestions enable row level security;
revoke insert, update, delete on public.search_suggestions from anon;
create policy search_suggestions_select on public.search_suggestions for select to anon, authenticated using (true);
create policy search_suggestions_insert_admin on public.search_suggestions for insert to authenticated with check ((select public.is_admin()));
create policy search_suggestions_update_admin on public.search_suggestions for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy search_suggestions_delete_admin on public.search_suggestions for delete to authenticated using ((select public.is_admin()));

-- 7. View: one row per series -------------------------------------------------------------------
create or replace view public.admin_series_overview
with (security_invoker = true) as
with ep as (
  select e.series_id,
         count(*)::int                                                          as added,
         (count(*) filter (where e.video_status = 'ready'))::int                as ready,
         (count(*) filter (where e.video_status = 'processing'))::int           as processing,
         (count(*) filter (where e.video_status = 'uploading'))::int            as uploading,
         (count(*) filter (where e.video_status = 'failed'))::int               as failed,
         (count(*) filter (where e.is_published and e.video_status = 'ready'))::int as live,
         min(e.position) filter (where e.video_status <> 'ready')               as first_gap
  from public.episodes e
  group by e.series_id
), held as (
  -- ready episodes positioned after the first episode that is not ready
  select e.series_id, count(*)::int as held_back
  from public.episodes e
  join ep on ep.series_id = e.series_id
  where e.video_status = 'ready' and e.position > ep.first_gap
  group by e.series_id
), calc as (
  select s.id, s.title, s.hook, s.genre, s.language, s.run_status, s.status, s.planned_episodes,
         s.free_episode_count, s.hero_position, s.trending_rank, s.tags, s.poster_url, s.updated_at,
         coalesce(ep.live, 0)       as live,
         coalesce(ep.ready, 0)      as ready,
         coalesce(ep.processing, 0) as processing,
         coalesce(ep.uploading, 0)  as uploading,
         coalesce(ep.failed, 0)     as failed,
         coalesce(ep.added, 0)      as added,
         coalesce(held.held_back, 0) as held_back,
         coalesce(btrim(s.poster_url), '') = '' as poster_missing
  from public.series s
  left join ep on ep.series_id = s.id
  left join held on held.series_id = s.id
)
select id, title, hook, genre, language, run_status, status, planned_episodes, free_episode_count,
       hero_position, trending_rank, tags, poster_url, updated_at,
       live, ready, processing, uploading, failed, added, held_back, poster_missing,
       (failed > 0 or poster_missing or (status = 'draft' and added = 0) or held_back > 0) as needs_attention
from calc;

revoke all on public.admin_series_overview from public, anon;
grant select on public.admin_series_overview to authenticated;

-- 8. RLS ---------------------------------------------------------------------------------------------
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

-- episodes: the public sees only published + ready episodes of live series
drop policy if exists "Admins can read all episodes" on public.episodes;
drop policy if exists "Admins can write episodes" on public.episodes;
drop policy if exists "Public can read episodes of live series" on public.episodes;
create policy episodes_select_anon on public.episodes for select to anon
  using (is_published and video_status = 'ready'
         and exists (select 1 from public.series s where s.id = episodes.series_id and s.status = 'live'));
create policy episodes_select_auth on public.episodes for select to authenticated
  using ((is_published and video_status = 'ready'
          and exists (select 1 from public.series s where s.id = episodes.series_id and s.status = 'live'))
         or (select public.is_admin()));
create policy episodes_insert_admin on public.episodes for insert to authenticated with check ((select public.is_admin()));
create policy episodes_update_admin on public.episodes for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy episodes_delete_admin on public.episodes for delete to authenticated using ((select public.is_admin()));

-- admins: full CRUD for admins
drop policy if exists "Admins can read admins" on public.admins;
create policy admins_all_admin on public.admins for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- feedback: admins read and update the status; users stay insert-only (6.4)
create policy feedback_select_admin on public.feedback for select to authenticated using ((select public.is_admin()));
create policy feedback_update_admin on public.feedback for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.feedback to authenticated;
grant update (status) on public.feedback to authenticated;

-- 9. Advisor fixes: trigger helpers must not be callable through /rest/v1/rpc ----------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

commit;
