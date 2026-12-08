-- READ-ONLY preflight for the hardened is_admin() (migration 20261209000100). Run it on the project
-- BEFORE applying that migration, e.g. in the SQL editor. Every statement is a SELECT: nothing is changed.
--
-- The new rule: an admin is a user whose CONFIRMED email in auth.users is on public.admins.
-- It must show: every admin has a confirmed user (nobody gets locked out), and no unconfirmed account
-- holds an admin address (the hole the new rule closes). Admin addresses are masked in the output.

-- 1. Who would still be an admin after the change, and who would be locked out?
select
  regexp_replace(a.email, '^(.).*(@.*)$', '\1***\2') as admin_email_masked,
  u.id is not null                                    as has_user,
  coalesce(u.email_confirmed_at is not null, false)   as email_confirmed,
  u.is_anonymous,
  u.raw_app_meta_data -> 'providers'                  as providers,
  u.last_sign_in_at
from public.admins a
left join auth.users u on lower(u.email) = a.email
order by a.email;

-- 2. Anyone holding an admin address WITHOUT having confirmed it (would be an admin today, not after).
select count(*) as unconfirmed_accounts_with_admin_email
from auth.users u
join public.admins a on a.email = lower(u.email)
where u.email_confirmed_at is null;

-- 3. How accounts sign in today (is email/password sign-up in use at all?).
select
  count(*)                                                            as users,
  count(*) filter (where is_anonymous)                                as guests,
  count(*) filter (where phone is not null and phone <> '')           as with_phone,
  count(*) filter (where email is not null and email_confirmed_at is null) as unconfirmed_email,
  count(*) filter (where raw_app_meta_data ->> 'provider' = 'email')  as email_provider
from auth.users;

-- 4. What is installed (is the migration already there? is pg_cron available?).
select
  to_regclass('public.sms_delivery_log') is not null                  as log_table_exists,
  (select installed_version from pg_available_extensions where name = 'pg_cron') as pg_cron_installed,
  (select default_version   from pg_available_extensions where name = 'pg_cron') as pg_cron_available,
  pg_get_functiondef('public.is_admin()'::regprocedure)               as current_is_admin;
