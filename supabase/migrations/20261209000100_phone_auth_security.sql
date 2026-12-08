-- Phone sign-in, backend part 2.
--  1. feedback.contact_phone is filled by the server from the signed-in user, only with consent.
--  2. is_admin() stops trusting an unverified email claim.

begin;

-- 1. contact_phone -----------------------------------------------------------------------------
-- The consumer insert grant never listed contact_phone, so a client cannot send one. This trigger sets
-- it from auth.users when the user agreed to be contacted (contact_ok) and has a CONFIRMED number.
create or replace function public.feedback_set_contact_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.contact_phone := null;
  if new.contact_ok then
    select '+' || u.phone into new.contact_phone
      from auth.users u
     where u.id = new.user_id and u.phone is not null and u.phone <> '' and u.phone_confirmed_at is not null;
  end if;
  return new;
end;
$$;
revoke execute on function public.feedback_set_contact_phone() from public, anon, authenticated;

drop trigger if exists feedback_set_contact_phone on public.feedback;
create trigger feedback_set_contact_phone
  before insert on public.feedback
  for each row execute function public.feedback_set_contact_phone();

-- 2. is_admin() --------------------------------------------------------------------------------
-- Before: the `email` claim in the token. That is only as good as the project's email sign-up: with
-- "Confirm email" off, anyone could register an admin's address and pass. Now the address must be the
-- user's CONFIRMED address in auth.users (Google and Apple confirm it). `user_metadata` is editable by
-- the user and is not used.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from auth.users u
      join public.admins a on a.email = lower(u.email)
     where u.id = (select auth.uid())
       and u.email_confirmed_at is not null
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

commit;
