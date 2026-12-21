-- Featured banner capacity: allow hero_position 1-20 (was 1-6). Keep in step with HERO_SLOTS in
-- admin/src/features/series-editor/editor-rules.ts. The app shows every featured series, so no app change.
alter table public.series drop constraint if exists series_hero_position_check;
alter table public.series
  add constraint series_hero_position_check
  check (hero_position is null or (hero_position between 1 and 20));
