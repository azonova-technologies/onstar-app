-- Removes exactly what admin_demo_seed.sql inserted (and the legacy 'seed' rows from the 2026-11-04 migration).
-- Run in Dashboard > SQL Editor (as postgres). After this the Series page shows the "No series yet" state.

begin;

-- f0001-f0003 from admin_demo_seed.sql, f0004-f0008 added by admin_support_tickets_seed.sql.
delete from public.feedback where id::text like '00000000-0000-4000-8000-0000000f000_';

-- Episodes go with their series (ON DELETE CASCADE).
delete from public.series where created_by in ('seed', 'demo-seed');
delete from public.episodes where id::text like '5eed0000-%';

delete from public.search_suggestions where term in ('ceo romance', 'revenge', 'naagin', 'cold case', 'saas bahu');

-- Demo users (and the profile/coins rows a signup trigger may have created for them).
delete from public.coins where user_id in (select id from auth.users where raw_user_meta_data ->> 'demo_seed' = 'true');
delete from public.profiles where id in (select id from auth.users where raw_user_meta_data ->> 'demo_seed' = 'true');
delete from auth.users where raw_user_meta_data ->> 'demo_seed' = 'true' and email like 'demo-user-%@demo.invalid';

commit;
