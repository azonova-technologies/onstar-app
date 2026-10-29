-- Feature 6.2 Settings: playback and notification settings on the user's profile.
-- Run after 20261021000000_profile_taste_preferences.sql (which turns on RLS and the own-row policies).
-- Safe to run more than once.

alter table public.profiles
  add column if not exists autoplay_next boolean not null default true,
  add column if not exists video_quality text not null default 'auto',
  add column if not exists data_saver boolean not null default false,
  add column if not exists notify_new_episodes boolean not null default true,
  add column if not exists notify_rewards boolean not null default true;

-- Values are the ids in src/constants/settings.ts (VIDEO_QUALITIES).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_video_quality_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_video_quality_check
      check (video_quality in ('auto', '1080p', '720p', '480p'));
  end if;
end
$$;

-- The row also holds coins / VIP state: clients may update only these columns (plus the 1.5 taste columns).
-- Guests are anonymous `authenticated` users, so this covers them too.
grant update (autoplay_next, video_quality, data_saver, notify_new_episodes, notify_rewards)
  on public.profiles to authenticated;
