-- Featured banner capacity: allow hero_position 1–6 (was 1–5).
alter table public.series drop constraint if exists series_hero_position_check;
alter table public.series
  add constraint series_hero_position_check
  check (hero_position is null or (hero_position between 1 and 6));
