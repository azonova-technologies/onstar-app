-- Recorded from the live project. Demo data in a migration cannot be removed cleanly; the removable demo seed is supabase/seed/admin_demo_seed.sql,
-- which deletes these legacy rows (series.created_by = 'seed') first. On a fresh database this file only inserts the first admin.
insert into public.admins (email) values ('preetham.techconsultant@okvevo.com') on conflict (email) do nothing;
