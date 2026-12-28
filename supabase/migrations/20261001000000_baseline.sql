-- Objects that were created by hand on the staging project before migrations started, so a new database
-- (production) can be built from this folder. Definitions copied from staging on 2026-12-28.
-- Each one is skipped if it already exists. Later migrations add the other profiles columns and policies.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.coins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer default 0
);

-- coins has no policies on purpose: the app cannot read or write it directly.
alter table public.profiles enable row level security;
alter table public.coins enable row level security;

do $do$
begin
  if to_regprocedure('public.handle_new_user()') is null then
    create function public.handle_new_user() returns trigger
    language plpgsql security definer set search_path to 'public'
    as $$
    begin
      insert into public.profiles (id) values (new.id);
      insert into public.coins (user_id, balance) values (new.id, 500);
      return new;
    end;
    $$;
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and tgrelid = 'auth.users'::regclass) then
    create trigger on_auth_user_created after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;

  -- Safety net: any table later created in public gets row-level security turned on.
  if to_regprocedure('public.rls_auto_enable()') is null then
    create function public.rls_auto_enable() returns event_trigger
    language plpgsql security definer set search_path to 'pg_catalog'
    as $$
    declare cmd record;
    begin
      for cmd in
        select * from pg_event_trigger_ddl_commands()
        where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
          and object_type in ('table', 'partitioned table')
      loop
        if cmd.schema_name = 'public' then
          begin
            execute format('alter table if exists %s enable row level security', cmd.object_identity);
          exception when others then
            raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
          end;
        end if;
      end loop;
    end;
    $$;
  end if;

  if not exists (select 1 from pg_event_trigger where evtname = 'ensure_rls') then
    create event trigger ensure_rls on ddl_command_end
      when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      execute function public.rls_auto_enable();
  end if;
end
$do$;
