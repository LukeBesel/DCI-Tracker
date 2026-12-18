-- Sign-in required even for the shared, non-group feed. Keep group membership checks.
revoke usage on schema cadence_private from anon;
revoke execute on function public.tour_feed,public.tour_stream,cadence_private.tour_feed,
 cadence_private.stream,cadence_private.can_view_clip from public,anon;
grant execute on function public.tour_feed,public.tour_stream,cadence_private.tour_feed,
 cadence_private.stream,cadence_private.can_view_clip to authenticated;
alter policy view_uploaded on storage.objects to authenticated;

alter table public.tour_clips add column ensemble text not null default 'Other'
 check(ensemble in ('DCI World Class','DCI Open Class','DCI All-Age','DCI Other','BOA','WGI Color Guard','WGI Percussion','WGI Winds','Other'));
grant insert(ensemble) on public.tour_clips to authenticated;
create function cadence_private.member_stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text,ensemble_type text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint,ensemble text)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id),c.ensemble
 from public.tour_clips c where auth.uid() is not null and (ensemble_type='' or c.ensemble=ensemble_type or (ensemble_type in ('DCI','WGI') and c.ensemble like ensemble_type||' %')) and not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (category='all' or category=c.kind or (category='music' and c.kind in ('pdf','audio')))
 and (ordering<>'following' or c.corps=any(follows))
 and (ordering<>'hot' or c.created_at>=now()-interval '30 days')
 order by case when ordering='hot' then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;
create function public.member_stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text,ensemble_type text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint,ensemble text)
 language sql stable security invoker set search_path='' as $$
 select * from cadence_private.member_stream(room,team,ordering,skip_rows,follows,category,ensemble_type) $$;
revoke execute on function public.member_stream,cadence_private.member_stream from public,anon;
grant execute on function public.member_stream,cadence_private.member_stream to authenticated;
