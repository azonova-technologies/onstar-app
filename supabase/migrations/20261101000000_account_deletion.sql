-- Feature 6.5 Delete account: every user-data foreign key deletes with the account.
-- The `delete-account` Edge Function calls auth.admin.deleteUser(uid); for that to remove the user's
-- data (and not be refused by it), every FK in `public` that points at auth.users or public.profiles
-- must be ON DELETE CASCADE (6.5-J, Q6).
--
-- This finds every such FK that isn't cascading yet and recreates it, with the same name, columns and
-- target, as ON DELETE CASCADE. Tables that don't exist yet are simply not found, so it is safe to run
-- before the pending 5.x tables (notifications, saved_series, watch_progress, episode_unlocks,
-- push_tokens) exist. **Run it again after creating any new table that points at a user.**
-- Safe to run more than once: a second run finds nothing to change. No secrets.

do $$
declare
  fk record;
  local_cols text;
  target_cols text;
begin
  for fk in
    select
      c.oid,
      c.conname,
      c.conrelid,
      c.confrelid,
      c.conkey,
      c.confkey,
      c.condeferrable,
      c.condeferred
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f'
      and n.nspname = 'public'
      and c.confdeltype <> 'c'  -- 'c' = cascade already
      and (
        c.confrelid = 'auth.users'::regclass
        or c.confrelid = to_regclass('public.profiles')
      )
  loop
    select string_agg(quote_ident(a.attname), ', ' order by k.ord)
      into local_cols
      from unnest(fk.conkey) with ordinality as k(attnum, ord)
      join pg_attribute a on a.attrelid = fk.conrelid and a.attnum = k.attnum;

    select string_agg(quote_ident(a.attname), ', ' order by k.ord)
      into target_cols
      from unnest(fk.confkey) with ordinality as k(attnum, ord)
      join pg_attribute a on a.attrelid = fk.confrelid and a.attnum = k.attnum;

    execute format(
      'alter table %s drop constraint %I, add constraint %I foreign key (%s) references %s (%s) on delete cascade%s',
      fk.conrelid::regclass,
      fk.conname,
      fk.conname,
      local_cols,
      fk.confrelid::regclass,
      target_cols,
      case
        when fk.condeferred then ' deferrable initially deferred'
        when fk.condeferrable then ' deferrable'
        else ''
      end
    );

    raise notice 'account_deletion: % on % now deletes with the account', fk.conname, fk.conrelid::regclass;
  end loop;
end
$$;

-- Check (report §8): every FK to a user, with its delete rule. All rows should say CASCADE.
--
-- select c.conrelid::regclass as "table", c.conname as "constraint", c.confrelid::regclass as "references",
--        case c.confdeltype when 'c' then 'CASCADE' when 'a' then 'NO ACTION' when 'r' then 'RESTRICT'
--                           when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' end as on_delete
-- from pg_constraint c
-- where c.contype = 'f'
--   and c.connamespace = 'public'::regnamespace
--   and (c.confrelid = 'auth.users'::regclass or c.confrelid = to_regclass('public.profiles'))
-- order by 1, 2;
