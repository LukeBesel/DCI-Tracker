create table public.tour_groups(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(length(trim(title)) between 2 and 60), invite uuid not null unique default gen_random_uuid());
create table public.tour_members(
 group_id uuid references public.tour_groups on delete cascade, user_id uuid references auth.users on delete cascade,
 nickname text not null check(length(trim(nickname)) between 2 and 32), approved boolean not null default false, primary key(group_id,user_id));
create table public.tour_clips(
 id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references auth.users on delete cascade,
 nickname text not null check(length(trim(nickname)) between 2 and 32),
 corps text not null check(length(trim(corps)) between 1 and 110),caption text not null check(length(trim(caption)) between 1 and 240),
 group_id uuid references public.tour_groups on delete cascade, youtube text check(youtube ~ '^[a-zA-Z0-9_-]{11}$'),
 created_at timestamptz not null default now(), hidden boolean not null default false);
create index clip_time on public.tour_clips(created_at desc);
create index clip_group on public.tour_clips(group_id);
create index clip_author on public.tour_clips(author);
create index group_owner on public.tour_groups(owner_id);
create index member_user on public.tour_members(user_id);
create table public.tour_likes(clip_id uuid references public.tour_clips on delete cascade,user_id uuid default auth.uid() references auth.users on delete cascade,primary key(clip_id,user_id));
create table public.tour_reports(clip_id uuid references public.tour_clips on delete cascade,user_id uuid default auth.uid() references auth.users on delete cascade,primary key(clip_id,user_id));
create index likes_user on public.tour_likes(user_id);
create index reports_user on public.tour_reports(user_id);
alter table public.tour_groups enable row level security;
alter table public.tour_members enable row level security;
alter table public.tour_clips enable row level security;
alter table public.tour_likes enable row level security;
alter table public.tour_reports enable row level security;
revoke all on public.tour_groups,public.tour_members,public.tour_clips,public.tour_likes,public.tour_reports from public,anon,authenticated;
grant select,insert(title) on public.tour_groups to authenticated;
grant select,update(approved),delete on public.tour_members to authenticated;
grant select,delete,insert(nickname,corps,caption,group_id,youtube) on public.tour_clips to authenticated;
grant select,insert(clip_id),delete on public.tour_likes to authenticated;
grant insert(clip_id) on public.tour_reports to authenticated;
create schema if not exists cadence_private;
grant usage on schema cadence_private to authenticated,anon;
create function cadence_private.owns(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.tour_groups where id=g and owner_id=auth.uid()) $$;
create function cadence_private.member(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select cadence_private.owns(g) or exists(select from public.tour_members where group_id=g and user_id=auth.uid() and approved) $$;
create policy group_read on public.tour_groups for select to authenticated using(owner_id=(select auth.uid()) or cadence_private.member(id));
create policy group_new on public.tour_groups for insert to authenticated with check(owner_id=(select auth.uid()));
create policy roster on public.tour_members for select to authenticated using(cadence_private.owns(group_id) or user_id=(select auth.uid()));
create policy decide on public.tour_members for update to authenticated using(cadence_private.owns(group_id)) with check(cadence_private.owns(group_id));
create policy remove_member on public.tour_members for delete to authenticated using(cadence_private.owns(group_id) or user_id=(select auth.uid()));
create function public.request_tour_group(code uuid,alias_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.tour_members(group_id,user_id,nickname)
 select id,auth.uid(),alias_name from public.tour_groups where invite=code and owner_id<>auth.uid()
 on conflict do nothing;
 if not found then raise exception 'Unknown invite or already requested';end if;
end $$;
revoke all on function public.request_tour_group from public,anon;
grant execute on function public.request_tour_group to authenticated;
create policy read_clip on public.tour_clips for select to authenticated using(not hidden and (group_id is null or cadence_private.member(group_id)));
create policy post on public.tour_clips for insert to authenticated with check(author=(select auth.uid()) and (group_id is null or cadence_private.member(group_id)));
create policy remove_clip on public.tour_clips for delete to authenticated using(author=(select auth.uid()) or cadence_private.owns(group_id));
create policy like_post on public.tour_likes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select from public.tour_clips where id=clip_id));
create policy own_likes on public.tour_likes for select to authenticated using(user_id=(select auth.uid()));
create policy unlike on public.tour_likes for delete to authenticated using(user_id=(select auth.uid()));
create policy flag on public.tour_reports for insert to authenticated with check(user_id=(select auth.uid()) and exists(select from public.tour_clips where id=clip_id));
create function cadence_private.moderate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (select count(*) from public.tour_reports where clip_id=new.clip_id)>=3 then
 update public.tour_clips set hidden=true where id=new.clip_id;
 end if;return new;
end $$;
create trigger review after insert on public.tour_reports for each row execute function cadence_private.moderate();
create function public.tour_feed(room uuid default null,team text default '',popular boolean default false,skip_rows integer default 0)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room)
 from public.tour_clips c where not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.youtube is not null or exists(select from storage.objects o where o.bucket_id='cadence-clips' and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (not popular or c.created_at>=now()-interval '30 days')
 order by case when popular then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;
revoke all on function public.tour_feed from public;
grant execute on function public.tour_feed to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('cadence-clips','cadence-clips',false,20971520,array['video/mp4','video/webm']);
create function cadence_private.can_view_clip(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.tour_clips where id::text=path and not hidden and youtube is null and (group_id is null or cadence_private.member(group_id))) $$;
create function cadence_private.can_upload_clip(path text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(938251);
 return exists(select from public.tour_clips where id::text=path and not hidden and youtube is null and author=auth.uid() and (group_id is null or cadence_private.member(group_id)))
 and (select count(*) from storage.objects where bucket_id='cadence-clips')<36
 and (select count(*) from storage.objects where bucket_id='cadence-clips' and owner_id=auth.uid()::text)<4;
end $$;
create policy view_uploaded on storage.objects for select to anon,authenticated using(bucket_id='cadence-clips' and cadence_private.can_view_clip(name));
create policy post_video on storage.objects for insert to authenticated with check(bucket_id='cadence-clips' and cadence_private.can_upload_clip(name));
create policy delete_video on storage.objects for delete to authenticated using(bucket_id='cadence-clips' and (owner_id=(select auth.uid())::text or exists(select from public.tour_clips c where c.id::text=storage.objects.name and cadence_private.owns(c.group_id))));
