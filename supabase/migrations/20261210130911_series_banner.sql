-- Wide (16:9, ≥ 1920 px) artwork for the desktop hero. Optional: the hero falls back to the poster.
alter table public.series
  add column if not exists banner_url text,
  add column if not exists banner_r2_key text;
