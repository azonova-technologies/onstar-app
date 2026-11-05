-- OnStar Admin demo seed: the 7 series from the Series list wireframe (p.1), their episodes, 3 feedback
-- rows (so the Support tickets badge shows 3) and the search suggestions.
-- Removable: run admin_demo_seed_cleanup.sql. Safe to run again (it clears its own rows first).
-- Run in Dashboard > SQL Editor (as postgres). Needs migration 20261105095350_admin_catalogue_v2 first.
--
-- Fixed ids so cleanup deletes exactly these rows:
--   series.id            = the app's slug ids (the app keys saved lists and URLs on them), created_by = 'demo-seed'
--   episodes.id          = 5eed0000-<series no. 0001..0007>-4000-8000-<position, 12 digits>
--   demo auth users      = 00000000-0000-4000-8000-0000000d000{1,2,3}   (demo-user-N@demo.invalid)
--   feedback.id          = 00000000-0000-4000-8000-0000000f000{1,2,3}
-- Posters: no Cloudflare R2 yet, so every poster except Kolkata Files points at a fake https://demo.invalid URL.
-- Those links do not load. poster_r2_key stays null.
-- "Today 17:40" and "4 min ago" are computed from now() when this runs, so they age.

begin;

alter table public.series disable trigger user;
alter table public.episodes disable trigger user;

-- 1. Remove the demo rows an earlier migration inserted (created_by = 'seed') and any earlier run of this seed.
delete from public.feedback where id in (
  '00000000-0000-4000-8000-0000000f0001', '00000000-0000-4000-8000-0000000f0002', '00000000-0000-4000-8000-0000000f0003');
delete from public.series where created_by in ('seed', 'demo-seed');

-- 2. Demo users (feedback.user_id is a foreign key to auth.users). A trigger may add profile/coins rows.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at, is_anonymous)
select ('00000000-0000-4000-8000-0000000d000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'demo-user-' || n || '@demo.invalid', now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{"demo_seed":true}'::jsonb, now(), now(), false
from generate_series(1, 3) as n
on conflict (id) do nothing;

-- 3. Series
do $$
declare
  ist_today timestamptz := (date_trunc('day', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata';
begin
  insert into public.series
    (id, title, hook, genre, language, run_status, status, planned_episodes, free_episode_count,
     hero_position, trending_rank, tags, cast_members, poster_url, like_count, published_at, created_by, created_at, updated_at)
  values
    ('ceo-secret-bride', 'CEO''s Secret Bride', 'A contract marriage with her boss was supposed to last one year. Then he fell first.',
     'romance', 'hindi', 'ongoing', 'live', 60, 4, 1, 2, '{CEO,"contract marriage","boss romance"}', '{"Avery Kapoor","Rohan Malhotra"}',
     'https://demo.invalid/posters/ceo-secret-bride.jpg', 128400, '2026-03-14', 'demo-seed', '2026-03-14',
     least(now(), ist_today + interval '17 hours 40 minutes')),
    ('return-of-the-heiress', 'Return of the Heiress', 'Thrown out on her wedding day, she comes back owning the family company.',
     'revenge', 'hindi', 'ongoing', 'live', 80, 4, 2, 1, '{heiress,betrayal,"second chance"}', '{"Ishita Rao","Vikram Sethi"}',
     'https://demo.invalid/posters/return-of-the-heiress.jpg', 215700, '2026-02-02', 'demo-seed', '2026-02-02',
     ist_today - interval '1 day' + interval '14 hours 15 minutes'),
    ('bengaluru-roommates', 'Bengaluru Roommates', 'Four techies, one 2BHK, and a landlord who lives in the WhatsApp group.',
     'comedy', 'english', 'completed', 'live', 12, 4, null, null, '{roommates,startup,friends}', '{"Nikhil Gowda","Sneha Hegde"}',
     'https://demo.invalid/posters/bengaluru-roommates.jpg', 9400, '2026-10-21', 'demo-seed', '2026-10-21',
     timestamptz '2026-10-28 11:00 +05:30'),
    ('midnight-witness', 'Midnight Witness', 'A night-shift nurse sees a murder through a hospital window. The killer saw her too.',
     'thriller', 'hindi', 'ongoing', 'live', 40, 3, 3, 3, '{murder,witness,mystery}', '{"Daniel Brooks","Ananya Sen"}',
     'https://demo.invalid/posters/midnight-witness.jpg', 152300, '2026-05-30', 'demo-seed', '2026-05-30',
     timestamptz '2026-10-27 16:30 +05:30'),
    ('monsoon-hearts', 'Monsoon Hearts', 'Two rival chefs, one Chennai food truck, and a rainy season neither will forget.',
     'romance', 'tamil', 'ongoing', 'draft', 50, 4, null, null, '{chefs,"rivals to lovers",rain}', '{"Meera Iyer","Karthik Raman"}',
     'https://demo.invalid/posters/monsoon-hearts.jpg', 40210, null, 'demo-seed', '2026-10-18',
     now() - interval '4 minutes'),
    ('kolkata-files', 'Kolkata Files', 'A journalist''s missing notebook names every powerful man in the city.',
     'crime', 'bengali', 'ongoing', 'draft', 50, 4, null, null, '{detective,"cold case",conspiracy}', '{"Ritwik Bose","Moumita Das"}',
     null, 33100, null, 'demo-seed', '2026-10-15',
     timestamptz '2026-11-02 12:00 +05:30'),
    ('last-maharani', 'The Last Maharani', 'Widowed at nineteen, she has one monsoon to save her kingdom from the Company.',
     'historical', 'hindi', 'completed', 'unpublished', 10, 4, null, null, '{royalty,palace,partition}', '{"Rani Chauhan","Devendra Rathore"}',
     'https://demo.invalid/posters/last-maharani.jpg', 88100, '2026-10-06', 'demo-seed', '2026-10-06',
     timestamptz '2026-10-20 10:00 +05:30');
end $$;

-- 4. Episodes (position 1..n). id = 5eed0000-<series no.>-4000-8000-<position>
create temporary table _demo_episodes (series_no int, series_id text, position int, video_status text, is_published boolean) on commit drop;
insert into _demo_episodes
select 1, 'ceo-secret-bride',       n, 'ready', true from generate_series(1, 12) n union all
select 2, 'return-of-the-heiress',  n, 'ready', true from generate_series(1, 10) n union all
select 3, 'bengaluru-roommates',    n, 'ready', true from generate_series(1, 12) n union all
select 4, 'midnight-witness',       n, 'ready', true from generate_series(1, 8) n union all
select 4, 'midnight-witness',       9, 'failed', false union all
select 5, 'monsoon-hearts',         n, 'ready', false from generate_series(1, 5) n union all
select 5, 'monsoon-hearts',         6, 'processing', false union all
select 5, 'monsoon-hearts',         7, 'uploading', false union all
select 7, 'last-maharani',          n, 'ready', true from generate_series(1, 10) n;
-- Kolkata Files (series no. 6): no episodes, on purpose.

insert into public.episodes (id, series_id, position, title, video_status, is_published, published_at, error_reason, upload_started_at, created_at)
select (format('5eed0000-%s-4000-8000-%s', lpad(series_no::text, 4, '0'), lpad(position::text, 12, '0')))::uuid,
       series_id, position, 'Episode ' || position, video_status, is_published,
       case when is_published then now() else null end,
       case when video_status = 'failed' then 'Demo: the video could not be processed' else null end,
       case when video_status in ('uploading', 'processing') then now() - interval '10 minutes' else null end,
       now()
from _demo_episodes;

-- 5. Series timestamps were bumped by nothing (triggers are off), but set them once more to be sure.
update public.series s set updated_at = v.updated_at
from (values
  ('ceo-secret-bride', least(now(), (date_trunc('day', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata' + interval '17 hours 40 minutes')),
  ('monsoon-hearts', now() - interval '4 minutes')
) as v(id, updated_at)
where s.id = v.id;

-- 6. Feedback: 3 open items, so the Support tickets badge shows 3
insert into public.feedback (id, user_id, category, message, status, platform, app_version, app_language)
values
  ('00000000-0000-4000-8000-0000000f0001', '00000000-0000-4000-8000-0000000d0001', 'bug',
   'Demo: the player freezes for a second when I swipe to the next episode.', 'new', 'ios', '1.0.0', 'en'),
  ('00000000-0000-4000-8000-0000000f0002', '00000000-0000-4000-8000-0000000d0002', 'playback',
   'Demo: episode 9 of Midnight Witness never finishes loading.', 'new', 'android', '1.0.0', 'en'),
  ('00000000-0000-4000-8000-0000000f0003', '00000000-0000-4000-8000-0000000d0003', 'suggestion',
   'Demo: please add more Tamil romance series.', 'open', 'web', '1.0.0', 'ta')
on conflict (id) do nothing;

-- 7. Search suggestions (what Search shows before typing)
insert into public.search_suggestions (term, position) values
  ('ceo romance', 1), ('revenge', 2), ('naagin', 3), ('cold case', 4), ('saas bahu', 5)
on conflict (term) do nothing;

alter table public.series enable trigger user;
alter table public.episodes enable trigger user;

commit;
