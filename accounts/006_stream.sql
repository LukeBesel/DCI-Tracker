alter table public.tour_clips add column kind text not null default 'video'
 check(kind in ('video','post','announcement','pdf','audio')),
 add constraint private_music check(kind in ('video','post') or group_id is not null),
 add constraint video_only check(youtube is null or kind='video');
grant insert(kind) on public.tour_clips to authenticated;
create policy owner_announcements on public.tour_clips as restrictive for insert to authenticated
 with check(kind<>'announcement' or cadence_private.owns(group_id));
create table public.tour_comments(
 id uuid primary key default gen_random_uuid(),clip_id uuid not null references public.tour_clips on delete cascade,
 author uuid not null default auth.uid() references auth.users on delete cascade,
 nickname text not null check(length(trim(nickname)) between 2 and 32),
 body text not null check(length(trim(body)) between 1 and 240),created_at timestamptz not null default now());
create index comments_clip on public.tour_comments(clip_id,created_at);
create index comments_author on public.tour_comments(author);
alter table public.tour_comments enable row level security;
revoke all on public.tour_comments from public,anon,authenticated;
grant select,insert(clip_id,nickname,body),delete on public.tour_comments to authenticated;
create policy replies on public.tour_comments for select to authenticated using(exists(select 1 from public.tour_clips where id=clip_id));
create policy reply on public.tour_comments for insert to authenticated with check(author=(select auth.uid()) and exists(select 1 from public.tour_clips where id=clip_id));
create policy retract on public.tour_comments for delete to authenticated using(author=(select auth.uid()) or exists(select 1 from public.tour_clips where id=clip_id and (author=(select auth.uid()) or cadence_private.owns(group_id))));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('cadence-scores','cadence-scores',false,10485760,array['audio/mpeg','audio/mp4','application/pdf']);
create function cadence_private.music_upload(path text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(938252);
 return exists(select 1 from public.tour_clips where id::text=path and kind in ('pdf','audio') and not hidden and author=auth.uid() and cadence_private.member(group_id))
 and (select count(*) from storage.objects where bucket_id='cadence-scores')<16
 and (select count(*) from storage.objects where bucket_id='cadence-scores' and owner_id=auth.uid()::text)<6;
end $$;
create policy upload_music on storage.objects for insert to authenticated with check(bucket_id='cadence-scores' and cadence_private.music_upload(name));
create policy view_music on storage.objects for select to authenticated using(bucket_id='cadence-scores' and exists(
 select from public.tour_clips c where c.id::text=storage.objects.name and c.kind in ('pdf','audio') and cadence_private.member(c.group_id)));
create policy remove_music on storage.objects for delete to authenticated using(bucket_id='cadence-scores' and (owner_id=(select auth.uid())::text or exists(select from public.tour_clips c where c.id::text=storage.objects.name and cadence_private.owns(c.group_id))));
create function cadence_private.stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id)
 from public.tour_clips c where not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (category='all' or category=c.kind or (category='music' and c.kind in ('pdf','audio')))
 and (ordering<>'following' or c.corps=any(follows))
 and (ordering<>'hot' or c.created_at>=now()-interval '30 days')
 order by case when ordering='hot' then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;
create function public.tour_stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint)
 language sql stable security invoker set search_path='' as $$
 select * from cadence_private.stream(room,team,ordering,skip_rows,follows,category) $$;
revoke execute on function public.tour_stream from public;
grant execute on function public.tour_stream to anon,authenticated;
create function public.tour_inbox() returns table(group_id uuid,title text,posted timestamptz)
 language sql stable security invoker set search_path='' as $$
 select c.group_id,g.title,max(c.created_at) from public.tour_clips c join public.tour_groups g on g.id=c.group_id
 where c.kind='announcement' and c.author<>auth.uid() group by c.group_id,g.title order by max(c.created_at) desc $$;
revoke execute on function public.tour_inbox from public,anon;
grant execute on function public.tour_inbox to authenticated;
