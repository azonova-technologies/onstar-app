-- Feature 1.5 Taste picker: genres and languages on the user's profile.
-- Values are lowercase slugs defined in src/constants/taste-picker.ts (e.g. 'romance', 'hindi').
-- Safe to run more than once.

alter table public.profiles
  add column if not exists genres text[] not null default '{}',
  add column if not exists languages text[] not null default '{}';

alter table public.profiles enable row level security;

-- The row also holds coins / VIP state, so clients may update only the taste columns.
-- (RLS picks the rows; column grants pick the columns.)
revoke update on public.profiles from anon, authenticated;
grant update (genres, languages) on public.profiles to authenticated;

-- Each user (guests included) can read and update only their own row.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_select_own'
  ) then
    create policy profiles_select_own on public.profiles
      for select to authenticated
      using ((select auth.uid()) = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_update_own'
  ) then
    create policy profiles_update_own on public.profiles
      for update to authenticated
      using ((select auth.uid()) = id)
      with check ((select auth.uid()) = id);
  end if;
end
$$;
