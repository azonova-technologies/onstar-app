-- "Playable" must match the consumer app (playableRun): the unbroken run of published, ready,
-- Stream-backed episodes from EP 1. The `live` column counts such episodes anywhere in the series,
-- which let the Home-placement page feature a series the app cannot show (EP 1 missing or not
-- ready). `playable` is the run length: positions 1, 2, 3, … with no gap, so it is 0 when the app
-- hides the series entirely.
create or replace view public.admin_series_overview
with (security_invoker = true) as
with ep as (
  select e.series_id,
         count(*)::int                                                          as added,
         (count(*) filter (where e.video_status = 'ready'))::int                as ready,
         (count(*) filter (where e.video_status = 'processing'))::int           as processing,
         (count(*) filter (where e.video_status = 'uploading'))::int            as uploading,
         (count(*) filter (where e.video_status = 'failed'))::int               as failed,
         (count(*) filter (
           where e.is_published and e.video_status = 'ready' and e.stream_uid is not null
         ))::int                                                                as live,
         min(e.position) filter (
           where e.video_status <> 'ready' or e.stream_uid is null
         )                                                                      as first_gap
  from public.episodes e
  group by e.series_id
), held as (
  -- ready+stream episodes positioned after the first episode that is not playable
  select e.series_id, count(*)::int as held_back
  from public.episodes e
  join ep on ep.series_id = e.series_id
  where e.video_status = 'ready'
    and e.stream_uid is not null
    and ep.first_gap is not null
    and e.position > ep.first_gap
  group by e.series_id
), playable_run as (
  -- Length of the unbroken run from position 1 over the published+ready+stream set: a position
  -- belongs to the run exactly when it equals its own row number (positions 1, 2, … in order).
  -- The run stops at the first gap, and is 0 when position 1 itself is not playable.
  select series_id,
         coalesce(max(position) filter (where position = rn), 0)::int as playable
  from (
    select series_id, position,
           row_number() over (partition by series_id order by position) as rn
    from public.episodes
    where is_published and video_status = 'ready' and stream_uid is not null
  ) numbered
  group by series_id
), calc as (
  select s.id, s.title, s.hook, s.genre, s.language, s.run_status, s.status, s.planned_episodes,
         s.free_episode_count, s.hero_position, s.trending_rank, s.tags, s.poster_url, s.updated_at,
         coalesce(ep.live, 0)        as live,
         coalesce(ep.ready, 0)       as ready,
         coalesce(ep.processing, 0)  as processing,
         coalesce(ep.uploading, 0)   as uploading,
         coalesce(ep.failed, 0)      as failed,
         coalesce(ep.added, 0)       as added,
         coalesce(held.held_back, 0) as held_back,
         coalesce(playable_run.playable, 0) as playable,
         coalesce(btrim(s.poster_url), '') = '' as poster_missing
  from public.series s
  left join ep on ep.series_id = s.id
  left join held on held.series_id = s.id
  left join playable_run on playable_run.series_id = s.id
)
select id, title, hook, genre, language, run_status, status, planned_episodes, free_episode_count,
       hero_position, trending_rank, tags, poster_url, updated_at,
       live, ready, processing, uploading, failed, added, held_back, poster_missing,
       (failed > 0 or poster_missing or (status = 'draft' and added = 0) or held_back > 0) as needs_attention,
       playable
from calc;

revoke all on public.admin_series_overview from public, anon;
grant select on public.admin_series_overview to authenticated;
