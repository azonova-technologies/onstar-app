-- Recorded from the live project (applied 2026-11-04 outside the repo). Superseded in part by 20261105095350_admin_catalogue_v2.sql.
create table if not exists public.admins (email text primary key, created_at timestamptz not null default now());

create or replace function public.is_admin() returns boolean language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.admins a where a.email = (auth.jwt() ->> 'email')); $$;

create table if not exists public.series (
  id text primary key, title text not null, hook text, synopsis text, genre text, language text,
  status text not null default 'ongoing' check (status in ('ongoing', 'completed')),
  publish_state text not null default 'draft' check (publish_state in ('draft', 'live', 'unpublished')),
  planned_episodes integer not null default 0 check (planned_episodes >= 0),
  free_episodes integer not null default 0 check (free_episodes >= 0),
  poster_url text,
  hero_rank integer check (hero_rank is null or (hero_rank between 1 and 5)),
  tags text[] not null default '{}', cast_members text[] not null default '{}',
  created_by text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists series_hero_rank_unique on public.series (hero_rank) where hero_rank is not null;

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  series_id text not null references public.series(id) on delete cascade,
  episode_number integer not null check (episode_number > 0),
  state text not null default 'ready' check (state in ('ready', 'processing', 'uploading', 'failed')),
  access text not null default 'locked' check (access in ('free', 'locked')),
  updated_at timestamptz not null default now(),
  unique (series_id, episode_number)
);

create or replace function public.set_updated_at() returns trigger language plpgsql
as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists series_set_updated_at on public.series;
create trigger series_set_updated_at before update on public.series for each row execute function public.set_updated_at();
drop trigger if exists episodes_set_updated_at on public.episodes;
create trigger episodes_set_updated_at before update on public.episodes for each row execute function public.set_updated_at();

alter table public.admins enable row level security;
alter table public.series enable row level security;
alter table public.episodes enable row level security;
create policy "Admins can read admins" on public.admins for select to authenticated using (public.is_admin());
create policy "Public can read live series" on public.series for select to anon, authenticated using (publish_state = 'live');
create policy "Admins can read all series" on public.series for select to authenticated using (public.is_admin());
create policy "Admins can write series" on public.series for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read episodes of live series" on public.episodes for select to anon, authenticated
  using (exists (select 1 from public.series s where s.id = episodes.series_id and s.publish_state = 'live'));
create policy "Admins can read all episodes" on public.episodes for select to authenticated using (public.is_admin());
create policy "Admins can write episodes" on public.episodes for all to authenticated using (public.is_admin()) with check (public.is_admin());
