-- PROPOSED, NOT APPLIED. Phase 2 (R12): saves, likes and watch progress belong to the account, not the device.
-- Three owner-only tables. The app keeps its device stores as an offline cache and syncs to these once applied.
-- Review, then apply with `supabase db push` on a branch database first. Nothing here touches existing tables.

begin;

create table if not exists public.saved_series (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id text not null references public.series(id) on delete cascade,
  saved_at timestamptz not null default now(),
  -- Episodes released when saved; My List compares it later for "New EPs".
  seen_released_count integer check (seen_released_count is null or seen_released_count >= 0),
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
  furthest_episode_number integer not null check (furthest_episode_number > 0),
  -- History is hidden, never deleted: the data stays even though the History tab is gone (R20).
  hidden_from_history boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

create index if not exists series_likes_series_idx on public.series_likes (series_id);
create index if not exists saved_series_user_saved_idx on public.saved_series (user_id, saved_at desc);
create index if not exists watch_progress_user_updated_idx on public.watch_progress (user_id, updated_at desc);

drop trigger if exists watch_progress_set_updated_at on public.watch_progress;
create trigger watch_progress_set_updated_at
  before update on public.watch_progress
  for each row execute function public.set_updated_at();

alter table public.saved_series enable row level security;
alter table public.series_likes enable row level security;
alter table public.watch_progress enable row level security;

-- Each viewer reads and writes only their own rows.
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

-- Like counts on cards: a count per series without exposing who liked.
create or replace function public.series_like_count(p_series_id text) returns bigint
  language sql security definer set search_path = public stable
  as $$ select count(*) from public.series_likes where series_id = p_series_id; $$;
revoke execute on function public.series_like_count(text) from public, anon;
grant execute on function public.series_like_count(text) to authenticated;

commit;
