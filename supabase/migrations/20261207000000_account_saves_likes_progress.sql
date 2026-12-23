-- APPLIED to staging (OnStar-Staging) on 2026-12-22 as migration version 20261222093330 "account_saves_likes_progress", with this exact SQL.
-- Production: check before assuming it is applied there; if not, apply via the Supabase SQL editor. (This file keeps its original number; the applied version differs.)
--
-- W3: My List (saves), likes and watch progress / History belong to the account, not the device.
-- Three owner-only tables, keyed by (user_id, series_id). Anonymous guests have role `authenticated`
-- (they hold a real auth.users row), so they sync too; a guest who later signs in to an existing
-- account has their device data merged by the app (see src/features/sync), not by the database.
--
-- Apply order:
--   1. This file only. It depends on public.series (20261104194946_admin_catalogue_schema.sql) and
--      public.set_updated_at() from the same file; both already exist on staging and production.
--   2. Then ship the app build that contains src/features/sync. Until the tables exist the app keeps
--      working purely on the device (sync requests fail quietly and retry later).
--   Nothing else has to be applied before or after this file; it does not touch existing tables.
--
-- Idempotent: safe to run twice (create ... if not exists, drop ... if exists before create).
--
-- Rollback (loses every synced save/like/progress row; device copies stay on each device):
--   drop table if exists public.watch_progress, public.series_likes, public.saved_series;
--   drop function if exists public.watch_progress_touch();
--
-- Like counts: this file adds NO counter. The count on a card is still the catalogue's like_count plus
-- the viewer's own like, as before. A shared counter (and a way to count without exposing who liked)
-- needs its own design, so it is left out on purpose.

begin;

create table if not exists public.saved_series (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id text not null references public.series(id) on delete cascade,
  saved_at timestamptz not null default now(),
  -- Episodes released when saved / last opened from My List; My List compares it later for "New EPs".
  seen_released_count integer check (seen_released_count is null or seen_released_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

create table if not exists public.series_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id text not null references public.series(id) on delete cascade,
  liked_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

create table if not exists public.watch_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id text not null references public.series(id) on delete cascade,
  episode_number integer not null check (episode_number > 0),
  position_seconds integer not null default 0 check (position_seconds >= 0),
  -- 0 while the episode's length was not known yet.
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  -- The furthest episode reached: unlocks never go backwards when the viewer rewatches EP 3.
  furthest_episode_number integer not null check (furthest_episode_number > 0),
  -- History is hidden, never deleted (R20). The row counts as hidden while hidden_at > updated_at;
  -- watching again moves updated_at past it, so the series comes back by itself.
  hidden_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

-- Primary keys cover (user_id, series_id) lookups. These serve the ordered lists and cascades.
create index if not exists saved_series_user_saved_idx on public.saved_series (user_id, saved_at desc);
create index if not exists series_likes_series_idx on public.series_likes (series_id);
create index if not exists saved_series_series_idx on public.saved_series (series_id);
create index if not exists watch_progress_user_updated_idx on public.watch_progress (user_id, updated_at desc);
create index if not exists watch_progress_series_idx on public.watch_progress (series_id);

-- saved_series: any update (e.g. a new seen_released_count) bumps updated_at.
drop trigger if exists saved_series_set_updated_at on public.saved_series;
create trigger saved_series_set_updated_at
  before update on public.saved_series
  for each row execute function public.set_updated_at();

-- watch_progress: updated_at moves only when the playhead data changes. Hiding a row from History
-- (hidden_at only) must NOT bump it, or the row would un-hide itself (hidden_at > updated_at).
drop trigger if exists watch_progress_set_updated_at on public.watch_progress;
create or replace function public.watch_progress_touch() returns trigger
  language plpgsql set search_path = public
  as $$
begin
  if (new.episode_number, new.position_seconds, new.duration_seconds, new.furthest_episode_number)
     is distinct from
     (old.episode_number, old.position_seconds, old.duration_seconds, old.furthest_episode_number) then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;
create trigger watch_progress_set_updated_at
  before update on public.watch_progress
  for each row execute function public.watch_progress_touch();

alter table public.saved_series enable row level security;
alter table public.series_likes enable row level security;
alter table public.watch_progress enable row level security;

-- Each viewer (guests included) reads and writes only their own rows. Nobody else, not even `anon`.
drop policy if exists saved_series_own on public.saved_series;
create policy saved_series_own on public.saved_series
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists series_likes_own on public.series_likes;
create policy series_likes_own on public.series_likes
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists watch_progress_own on public.watch_progress;
create policy watch_progress_own on public.watch_progress
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.saved_series, public.series_likes, public.watch_progress from anon;
grant select, insert, update, delete on public.saved_series, public.series_likes, public.watch_progress to authenticated;

commit;
