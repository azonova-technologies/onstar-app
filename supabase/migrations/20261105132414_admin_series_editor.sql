-- Feature 2: Series editor.
-- RLS from feature 1 already gives admins full CRUD on series/episodes; Edge Functions use the
-- service role (bypasses RLS), so no extra policy is needed for their writes back to episodes.
-- This migration adds what the editor needs on top: atomic reorder, delete guards, a publish
-- guard and the stuck-upload sweep that feature 1 only described in a comment.

-- 1. Reorder in one transaction. (series_id, position) is UNIQUE and not deferrable, so positions
--    are first moved out of the way, then set to 1..n in the order given. SECURITY INVOKER: RLS
--    (admin update policy) still decides who may do this.
create or replace function public.reorder_episodes(p_series_id text, p_episode_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_existing integer;
  v_given integer := coalesce(array_length(p_episode_ids, 1), 0);
begin
  select count(*) into v_existing from public.episodes where series_id = p_series_id;
  if v_existing <> v_given
     or exists (select 1 from unnest(p_episode_ids) as u(id)
                where not exists (select 1 from public.episodes e where e.id = u.id and e.series_id = p_series_id)) then
    raise exception 'reorder_episodes: the id list must contain every episode of the series exactly once';
  end if;
  update public.episodes set position = position + 100000 where series_id = p_series_id;
  update public.episodes e
     set position = o.ord
    from unnest(p_episode_ids) with ordinality as o(id, ord)
   where e.id = o.id and e.series_id = p_series_id;
end;
$$;
revoke all on function public.reorder_episodes(text, uuid[]) from public, anon;
grant execute on function public.reorder_episodes(text, uuid[]) to authenticated;

-- 2. Delete guards (wireframe p.5 #12 and #13): a live series and a published episode cannot be deleted.
drop policy if exists series_delete_admin on public.series;
create policy series_delete_admin on public.series for delete to authenticated
  using ((select public.is_admin()) and status <> 'live');

drop policy if exists episodes_delete_admin on public.episodes;
create policy episodes_delete_admin on public.episodes for delete to authenticated
  using ((select public.is_admin()) and not is_published);

-- 3. Publish guard: an episode can only become published while its video is ready.
create or replace function public.episodes_publish_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) and new.video_status <> 'ready' then
    raise exception 'An episode can only be published when its video is ready';
  end if;
  if new.is_published and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.episodes_publish_guard() from public, anon, authenticated;

drop trigger if exists episodes_publish_guard on public.episodes;
create trigger episodes_publish_guard
  before insert or update on public.episodes
  for each row execute function public.episodes_publish_guard();

-- 4. Stuck uploads: still "uploading" 2 hours after upload_started_at => failed.
create or replace function public.fail_stuck_uploads()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.episodes
     set video_status = 'failed',
         error_reason = 'The upload did not finish within 2 hours. Upload the video again.'
   where video_status = 'uploading'
     and upload_started_at is not null
     and upload_started_at < now() - interval '2 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.fail_stuck_uploads() from public, anon, authenticated;
grant execute on function public.fail_stuck_uploads() to service_role;

-- Run it every 10 minutes (pg_cron; the sweep needs no network call).
create extension if not exists pg_cron;
select cron.unschedule('fail-stuck-uploads') where exists (select 1 from cron.job where jobname = 'fail-stuck-uploads');
select cron.schedule('fail-stuck-uploads', '*/10 * * * *', $cron$select public.fail_stuck_uploads()$cron$);
