alter table public.tour_likes add column reacted_at timestamptz;
alter table public.tour_likes alter column reacted_at set default now();
alter table public.tour_groups add column about text not null default '',
 add column pinned uuid references public.tour_clips(id) on delete set null,
 add column cover uuid references public.tour_clips(id) on delete set null;
create function cadence_private.room_action(room uuid,task text,value text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare admin boolean:=cadence_private.owns(room) or cadence_private.deputy(room);
begin
 if auth.uid() is null or not cadence_private.member(room) then raise exception 'Members only';end if;
 if task='members' then
  return (select coalesce(jsonb_agg(jsonb_build_object('name',d.display_name,'id',d.profile_id,'role',r.title) order by d.display_name),'[]')
   from (select owner_id as person,'Owner' as title from public.tour_groups where id=room union all
   select user_id,case when coowner then 'Co-owner' else 'Member' end from public.tour_members where group_id=room and approved) r
   join cadence_private.display_names d on d.user_id=r.person where cadence_private.allowed(d.user_id,false));
 elsif task='about' and admin and length(value)<=200 and cadence_private.clean_profile(value) then
  update public.tour_groups set about=trim(value) where id=room;
 elsif task in ('pin','cover') and admin and (value='' or exists(select from public.tour_clips c where c.group_id=room and c.id=nullif(value,'')::uuid and not c.hidden
  and cadence_private.allowed(c.author,false) and ((task='pin' and c.kind='announcement') or (task='cover' and c.kind='photo')))) then
  if task='pin' then update public.tour_groups set pinned=nullif(value,'')::uuid where id=room;
  else update public.tour_groups set cover=nullif(value,'')::uuid where id=room;end if;
 elsif task='rename' and length(trim(value::jsonb->>'title')) between 1 and 100 and cadence_private.clean_profile(value::jsonb->>'title') then
  update public.tour_clips set caption=trim(value::jsonb->>'title') where id=(value::jsonb->>'id')::uuid and group_id=room and kind in ('audio','pdf') and (author=auth.uid() or admin);
  if not found then raise exception 'File unavailable';end if;
 else raise exception 'Check your permissions and input';end if;
 return null;
end $$;
create function public.room_action(room uuid,task text,value text default '') returns jsonb language sql security invoker set search_path='' as $$select cadence_private.room_action(room,task,value)$$;
create function cadence_private.activity() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(a order by a.at_time desc),'[]') from (
 select d.profile_id as person,d.display_name as name,x.at_time,x.action,x.post
 from (
 select viewer as actor,changed as at_time,case when state='following' then 'followed you' else 'requested to follow you' end as action,null::uuid as post
 from cadence_private.connections where person=auth.uid() and state<>'blocked'
 union all
 select t.author,t.created_at,'replied',t.clip_id from public.tour_comments t where not exists(select from public.reply_reports r where r.reply_id=t.id and r.reporter=auth.uid())
 union all
 select user_id,reacted_at,'reacted',clip_id from public.tour_likes where reacted_at is not null
 ) x join cadence_private.display_names d on d.user_id=x.actor left join public.tour_clips c on c.id=x.post
 where x.actor<>auth.uid() and cadence_private.allowed(x.actor,false) and
 (x.post is null or (c.author=auth.uid() and not c.hidden and cadence_private.unreported(c.id) and (c.group_id is null or cadence_private.member(c.group_id))))
 and exists(select from cadence_private.display_names me where me.user_id=auth.uid() and me.notify)
 order by x.at_time desc limit 40) a
$$;
create function public.activity() returns jsonb language sql stable security invoker set search_path='' as $$select cadence_private.activity()$$;
revoke all on function cadence_private.activity,public.activity,cadence_private.room_action,public.room_action from public,anon;
grant execute on function cadence_private.activity,public.activity,cadence_private.room_action,public.room_action to authenticated;
create view cadence_private.moderation_queue with(security_invoker=true) as
 select kind,subject,reporter,created_at from cadence_private.review
 union all select 'post',clip_id,user_id,null from public.tour_reports
 union all select 'reply',reply_id,reporter,created_at from public.reply_reports;
create view cadence_private.storage_usage with(security_invoker=true) as
 select bucket_id,count(*) objects,sum(coalesce((metadata->>'size')::bigint,0)) bytes,count(*) filter(where metadata->>'size' is null) unknown_sizes from storage.objects group by bucket_id;
revoke all on cadence_private.moderation_queue,cadence_private.storage_usage from public,anon,authenticated;
