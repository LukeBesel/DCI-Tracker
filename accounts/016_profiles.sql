-- Profile IDs are stable and distinct from sign-in identities.
alter table cadence_private.display_names
 add column handle text unique check(handle ~ '^[a-z][a-z0-9_]{2,23}$'),
 add column bio text not null default '',
 add column instruments text[] not null default '{}',
 add column history jsonb not null default '[]',
 add column private_profile boolean not null default false,
 add column notify boolean not null default true;
create table cadence_private.connections(
 viewer uuid references auth.users on delete cascade,person uuid references auth.users on delete cascade,
 state text not null check(state in ('requested','following','blocked')),
 changed timestamptz default now() not null, primary key(viewer,person),check(viewer<>person));
create index connection_targets on cadence_private.connections(person,state);
create table cadence_private.saved(
 viewer uuid references auth.users on delete cascade,post uuid references public.tour_clips on delete cascade,
 saved_at timestamptz default now(),primary key(viewer,post));
create table cadence_private.review(
 reporter uuid references auth.users on delete cascade,subject uuid not null,kind text not null check(kind in ('profile','group','delete_account')),
 created_at timestamptz default now(),primary key(reporter,subject,kind));
alter table cadence_private.connections enable row level security;
alter table cadence_private.saved enable row level security;
alter table cadence_private.review enable row level security;
revoke all on cadence_private.connections,cadence_private.saved,cadence_private.review from public,anon,authenticated;
create function cadence_private.allowed(person uuid,details boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (person is null or person=auth.uid() or (
 not exists(select from cadence_private.connections c where c.state='blocked' and
 ((c.viewer=auth.uid() and c.person=$1) or (c.viewer=$1 and c.person=auth.uid()))) and
 (not details or not exists(select from cadence_private.display_names d where d.user_id=$1 and d.private_profile)
 or exists(select from cadence_private.connections c where c.viewer=auth.uid() and c.person=$1 and c.state='following'))))
$$;
create policy audience on public.tour_clips as restrictive for select to authenticated
 using(cadence_private.allowed(author,group_id is null));
create policy reply_audience on public.tour_comments as restrictive for select to authenticated
 using(cadence_private.allowed(author,false));
create function cadence_private.clean_profile(value text) returns boolean language sql immutable set search_path='' as $$
 select value !~ '[[:cntrl:]]' and regexp_replace(translate(lower(value),'013457','oieast'),'[^a-z]','','g')
 !~ '(cadenceadmin|officialcadence|cadencestaff|moderator|supportteam|fuck|shit|bitch|asshole|cunt|nigg[ae]|faggot|killyourself|porn|nazi|whore|rapist|slut|https|www)'
$$;
create function cadence_private.edit_card(card jsonb) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); nick text:=nullif(lower(trim(card->>'handle')),''); entry jsonb; instruments_list text[];
begin
 if uid is null or jsonb_typeof(card->'history') is distinct from 'array' or
 jsonb_typeof(card->'instruments') is distinct from 'array' or length(card::text)>18000 or
 length(card->>'bio')>180 or not cadence_private.clean_profile(coalesce(card->>'bio','')) or
 (nick is not null and (not cadence_private.clean_profile(nick) or nick ~ '(admin|official|cadence|support)')) or
 jsonb_array_length(card->'history')>40 or jsonb_array_length(card->'instruments')>20 then raise exception 'Invalid profile';end if;
 if exists(select from jsonb_array_elements(card->'instruments') v where jsonb_typeof(v)<>'string') then raise exception 'Invalid instruments';end if;
 instruments_list:=array(select distinct trim(x) from jsonb_array_elements_text(card->'instruments') x);
 if exists(select from unnest(instruments_list) x where x is null or length(x) not between 1 and 40 or not cadence_private.clean_profile(x)) then raise exception 'Invalid instrument';end if;
 for entry in select * from jsonb_array_elements(card->'history') loop
  if jsonb_typeof(entry)<>'object' or entry-array['name','type','role','part','start','end','visibility']<>'{}'::jsonb or
   exists(select from jsonb_each(entry) kv where jsonb_typeof(kv.value)<>'string') or
   length(trim(coalesce(entry->>'name',''))) not between 1 and 110 or length(entry::text)>520 or
   coalesce(entry->>'visibility','') not in ('members','followers','me') or
   coalesce(entry->>'start','') !~ '^(19|20)[0-9]{2}$' or
   (coalesce(entry->>'end','')<>'' and ((entry->>'end') !~ '^(19|20)[0-9]{2}$' or (entry->>'end')<(entry->>'start'))) or
   not cadence_private.clean_profile(entry::text) then raise exception 'Invalid ensemble';end if;
 end loop;
 update cadence_private.display_names set handle=nick,bio=trim(coalesce(card->>'bio','')),instruments=instruments_list,
 history=card->'history',private_profile=coalesce((card->>'private')::boolean,true),notify=coalesce((card->>'notify')::boolean,true)
 where user_id=uid;
 if not found then raise exception 'Profile missing';end if;
end $$;
create function cadence_private.connect(action text,target uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); other uuid; limited boolean;
begin
 if uid is null or target is null then raise exception 'Sign in required';end if;
 if action in ('save','unsave') then
  if action='unsave' then delete from cadence_private.saved where viewer=uid and post=target;return;end if;
  if not exists(select from public.tour_clips c where c.id=target and not c.hidden and (c.group_id is null or cadence_private.member(c.group_id)) and cadence_private.allowed(c.author,c.group_id is null) and cadence_private.unreported(c.id)) then raise exception 'Not available';end if;
  insert into cadence_private.saved(viewer,post) values(uid,target) on conflict do nothing;return;
 elsif action='report_group' and cadence_private.member(target) then
  insert into cadence_private.review values(uid,target,'group',now()) on conflict do nothing;return;
 elsif action='delete_account' and exists(select from cadence_private.display_names where user_id=uid and profile_id=target) then
  insert into cadence_private.review values(uid,target,'delete_account',now()) on conflict do nothing;return;
 end if;
 select user_id,private_profile into other,limited from cadence_private.display_names where profile_id=target;
 if other is null or uid=other then raise exception 'Unknown member';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(uid,other)::text||greatest(uid,other)::text,0));
 if action='report' then
  insert into cadence_private.review values(uid,target,'profile',now()) on conflict do nothing;
 elsif action='block' then
  delete from cadence_private.connections where viewer=other and person=uid and state<>'blocked';
  insert into cadence_private.connections values(uid,other,'blocked',now()) on conflict(viewer,person) do update set state='blocked',changed=now();
 elsif action='unblock' then delete from cadence_private.connections where viewer=uid and person=other and state='blocked';
 elsif action='unfollow' then delete from cadence_private.connections where viewer=uid and person=other and state<>'blocked';
 elsif action='remove' then delete from cadence_private.connections where viewer=other and person=uid and state<>'blocked';
 elsif action='accept' and cadence_private.allowed(other,false) then
  update cadence_private.connections set state='following',changed=now() where viewer=other and person=uid and state='requested';
 elsif action='follow' and cadence_private.allowed(other,false) then
  insert into cadence_private.connections values(uid,other,case when limited then 'requested' else 'following' end,now()) on conflict do nothing;
 else raise exception 'Not available';end if;
end $$;
create or replace function cadence_private.find_people(term text) returns table(profile_id uuid,display_name text)
 language sql stable security definer set search_path='' as $$
 select p.profile_id,p.display_name from cadence_private.display_names p
 where length(trim(term)) between 2 and 32 and cadence_private.allowed(p.user_id,false)
 and (strpos(lower(p.display_name),lower(trim(term)))>0 or strpos('@'||p.handle,lower(trim(term)))>0
 or (cadence_private.allowed(p.user_id,true) and exists(select from jsonb_array_elements(p.history) h
 where h->>'visibility'='members' and strpos(lower(h->>'name'),lower(trim(term)))>0)))
 order by (lower(p.display_name)=lower(trim(term))) desc,p.display_name limit 20
$$;
create or replace function cadence_private.public_profile(person uuid) returns jsonb
 language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',d.display_name,'id',d.profile_id,'mine',mine,'handle',d.handle,
 'private',d.private_profile,'visible',allowed,'state',rel,'notify',case when mine then d.notify end,
 'bio',case when allowed then d.bio end,'photo',case when allowed and exists(select from storage.objects o where o.bucket_id='cadence-portraits' and o.name=d.profile_id::text) then d.profile_id end,
 'instruments',case when allowed then d.instruments end,
 'followers',(select count(*) from cadence_private.connections f where f.person=d.user_id and state='following'),
 'following',(select count(*) from cadence_private.connections where viewer=d.user_id and state='following'),
 'history',coalesce((select jsonb_agg(h) from jsonb_array_elements(d.history) h where allowed and
 (mine or h->>'visibility'='members' or (h->>'visibility'='followers' and rel='following'))),'[]'),
 'posts',coalesce((select jsonb_agg(t order by t.created_at desc) from (
  select c.id,c.caption,c.created_at,c.kind,c.corps from public.tour_clips c
  where allowed and c.author=d.user_id and c.group_id is null and not c.hidden
  and (c.kind='post' or c.youtube is not null or exists(select from storage.objects o where
   o.bucket_id=case when c.kind='photo' then 'cadence-photos' else 'cadence-clips' end and o.name=c.id::text))
  and cadence_private.unreported(c.id) order by c.created_at desc limit 60
 ) t),'[]'))
 from cadence_private.display_names d cross join lateral (select d.user_id=auth.uid() mine,
 cadence_private.allowed(d.user_id,true) allowed,(select state from cadence_private.connections f where f.viewer=auth.uid() and f.person=d.user_id) rel) a
 where (($1 is null and d.user_id=auth.uid()) or d.profile_id=$1) and cadence_private.allowed(d.user_id,false)
$$;
create function cadence_private.my_network() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('people',coalesce((select jsonb_agg(jsonb_build_object('name',d.display_name,'id',d.profile_id,'state',c.state,'outgoing',c.viewer=auth.uid()) order by c.changed desc)
 from cadence_private.connections c join cadence_private.display_names d on d.user_id=case when c.viewer=auth.uid() then c.person else c.viewer end
 where c.viewer=auth.uid() or (c.person=auth.uid() and c.state<>'blocked')),'[]'),
 'saved',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'caption',c.caption,'name',c.nickname) order by s.saved_at desc)
 from cadence_private.saved s join public.tour_clips c on c.id=s.post where s.viewer=auth.uid() and not c.hidden
 and cadence_private.allowed(c.author,c.group_id is null) and (c.group_id is null or cadence_private.member(c.group_id)) and cadence_private.unreported(c.id)),'[]'))
$$;
create function public.edit_card(card jsonb) returns void language sql security invoker set search_path='' as $$select cadence_private.edit_card(card)$$;
create function public.connect_member(action text,target uuid) returns void language sql security invoker set search_path='' as $$select cadence_private.connect(action,target)$$;
create function public.my_network() returns jsonb language sql stable security invoker set search_path='' as $$select cadence_private.my_network()$$;
revoke execute on function cadence_private.allowed,cadence_private.edit_card,cadence_private.connect,cadence_private.my_network,public.edit_card,public.connect_member,public.my_network from public,anon;
grant execute on function cadence_private.allowed,cadence_private.edit_card,cadence_private.connect,cadence_private.my_network,public.edit_card,public.connect_member,public.my_network to authenticated;

create or replace function cadence_private.tour_feed(room uuid default null,team text default '',popular boolean default false,skip_rows integer default 0)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room)
 from public.tour_clips c where cadence_private.allowed(c.author,c.group_id is null) and not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.youtube is not null or exists(select from storage.objects o where o.bucket_id='cadence-clips' and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (not popular or c.created_at>=now()-interval '30 days')
 order by case when popular then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;

create or replace function cadence_private.stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id and cadence_private.allowed(t.author,false))
 from public.tour_clips c where cadence_private.allowed(c.author,c.group_id is null) and not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (category='all' or category=c.kind or (category='music' and c.kind in ('pdf','audio')))
 and (ordering<>'following' or c.corps=any(follows) or exists(select from cadence_private.connections f where f.viewer=auth.uid() and f.person=c.author and f.state='following'))
 and (ordering<>'hot' or c.created_at>=now()-interval '30 days')
 order by case when ordering='hot' then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;

create or replace function cadence_private.member_stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text,ensemble_type text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint,ensemble text)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id and cadence_private.allowed(t.author,false)),c.ensemble
 from public.tour_clips c where auth.uid() is not null and (ensemble_type='' or c.ensemble=ensemble_type or (ensemble_type in ('DCI','WGI') and c.ensemble like ensemble_type||' %')) and cadence_private.allowed(c.author,c.group_id is null) and not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='photo' then 'cadence-photos' when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (category='all' or category=c.kind or (category='music' and c.kind in ('pdf','audio')))
 and (ordering<>'following' or c.corps=any(follows) or exists(select from cadence_private.connections f where f.viewer=auth.uid() and f.person=c.author and f.state='following'))
 and (ordering<>'hot' or c.created_at>=now()-interval '30 days')
 order by case when ordering='hot' then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;

create or replace function cadence_private.reactions(ids uuid[]) returns table(id uuid,mine text,counts jsonb)
 language sql stable security definer set search_path='' as $$
 select x.clip_id,max(x.own),jsonb_object_agg(x.reaction,x.n) from (
 select l.clip_id,l.reaction,count(*) n,max(l.reaction) filter(where l.user_id=auth.uid()) own
 from public.tour_likes l join public.tour_clips c on c.id=l.clip_id
 where auth.uid() is not null and l.clip_id=any(ids[1:12]) and cadence_private.allowed(c.author,c.group_id is null) and not c.hidden
 and (c.group_id is null or cadence_private.member(c.group_id))
 group by l.clip_id,l.reaction) x group by x.clip_id
$$;

create or replace function cadence_private.byline(item uuid,is_reply boolean) returns uuid
 language sql stable security definer set search_path='' as $$
 select p.profile_id from public.tour_clips c
 left join public.tour_comments r on is_reply and r.clip_id=c.id and r.id=item
 join cadence_private.display_names p on p.user_id=case when is_reply then r.author else c.author end
 where (case when is_reply then r.id else c.id end)=item and auth.uid() is not null and cadence_private.allowed(p.user_id,false)
 and cadence_private.allowed(c.author,c.group_id is null) and not c.hidden and (c.group_id is null or cadence_private.member(c.group_id))
$$;

create or replace function cadence_private.photo_access(path text,mode text) returns boolean
language plpgsql security definer set search_path='' as $$
declare writer uuid; room uuid; parent uuid;
begin
 if auth.uid() is null then return false;end if;
 select c.author,c.group_id,c.author into writer,room,parent from public.tour_clips c where c.id::text=path and c.kind='photo' and cadence_private.allowed(c.author,c.group_id is null) and not c.hidden;
 if not found then
  select r.author,c.group_id,c.author into writer,room,parent from public.tour_comments r join public.tour_clips c on c.id=r.clip_id where r.id::text=path and r.photo and cadence_private.allowed(c.author,c.group_id is null) and not c.hidden;
  if not found then return false;end if;
 end if;
 if room is not null and not cadence_private.member(room) then return false;end if;
 if mode='read' then return cadence_private.allowed(writer,false) and cadence_private.allowed(parent,room is null) and cadence_private.unreported(coalesce((select clip_id from public.tour_comments where id::text=path),(select id from public.tour_clips where id::text=path))) and not exists(select from public.reply_reports where reply_id::text=path and reporter=auth.uid());end if;
 if mode='delete' then return auth.uid()=writer or auth.uid()=parent or cadence_private.owns(room);end if;
 if mode<>'write' or writer is distinct from auth.uid() then return false;end if;
 perform pg_advisory_xact_lock(938252);
 return (select count(*) from storage.objects where bucket_id='cadence-photos')<80
 and (select count(*) from storage.objects where bucket_id='cadence-photos' and owner_id=auth.uid()::text)<16;
end $$;

create or replace function cadence_private.can_view_clip(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.tour_clips where id::text=path and cadence_private.allowed(author,group_id is null) and not hidden and youtube is null and (group_id is null or cadence_private.member(group_id))) $$;
-- Recheck access through the post read policy before returning author photos.
create function public.post_people(ids uuid[]) returns table(post_id uuid,person uuid,photo text,saved boolean,preview boolean)
language sql stable security invoker set search_path='' as $$
 select c.id,cadence_private.byline(c.id,false),null::text,false,false from public.tour_clips c where c.id=any(ids[1:12])
$$;
revoke execute on function public.post_people from public,anon;
grant execute on function public.post_people to authenticated;
