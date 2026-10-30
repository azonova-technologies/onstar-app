-- Feature 6.3 Edit profile: name, receipts email and photo URL on the user's profile.
-- Run after 20261021000000_profile_taste_preferences.sql (RLS + own-row policies) and
-- 20261029000000_profile_settings.sql. Safe to run more than once.
--
-- Meaning of the values (6.3-T):
--   NULL = never set: the app shows Google's name / photo / sign-in email instead.
--   ''   = cleared on purpose (contact_email, avatar_url): no fallback to Google.
-- No phone column: mobile number + OTP comes later.

alter table public.profiles
  add column if not exists display_name text,
  add column if not exists contact_email text,
  add column if not exists avatar_url text;

do $$
begin
  -- Name: 1–50 characters, no leading or trailing spaces (the app trims before saving).
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_display_name_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_display_name_check
      check (
        display_name is null
        or (char_length(display_name) between 1 and 50 and display_name = btrim(display_name))
      );
  end if;

  -- Receipts email: empty, or lowercase, at most 254 characters, same format rule as the app
  -- (EMAIL_PATTERN in src/constants/edit-profile.ts).
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_contact_email_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_contact_email_check
      check (
        contact_email is null
        or contact_email = ''
        or (
          char_length(contact_email) <= 254
          and contact_email = lower(contact_email)
          and contact_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
        )
      );
  end if;

  -- Photo: empty, or an http(s) URL (our `avatars` bucket, or Google's photo) of sensible length.
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_avatar_url_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_avatar_url_check
      check (
        avatar_url is null
        or avatar_url = ''
        or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https?://')
      );
  end if;
end
$$;

-- The row also holds coins / VIP state: clients may update only these three (plus the 1.5 and 6.2
-- columns). RLS (1.5) limits every update to the user's own row.
grant update (display_name, contact_email, avatar_url) on public.profiles to authenticated;
