-- Only the profile RPC can change a name. Old clients cannot supply an alias.
create table cadence_private.display_names(
 user_id uuid primary key references auth.users on delete cascade,
 display_name text not null, changed_at timestamptz not null default now()
);
create unique index display_key on cadence_private.display_names(lower(display_name));
alter table cadence_private.display_names enable row level security;
revoke all on cadence_private.display_names from public,anon,authenticated;

create function cadence_private.display_profile(proposed text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p cadence_private.display_names; clean text; folded text;
begin
 if uid is null then raise exception 'Sign in required'; end if;
 if proposed is not null then perform pg_advisory_xact_lock(hashtextextended(uid::text,0)); end if;
 select * into p from cadence_private.display_names where user_id=uid;
 if proposed is not null then
  if p.changed_at + interval '30 days'>now() then raise exception 'Wait 30 days between name changes'; end if;
  clean:=trim(regexp_replace(proposed,' +',' ','g'));
  if length(clean) not between 3 and 24 or clean !~ '^[A-Za-z0-9][A-Za-z0-9 _.''-]*[A-Za-z0-9]$' or clean !~ '[A-Za-z]' then
   raise exception 'Invalid display name';end if;
  folded:=regexp_replace(translate(lower(clean),'013457','oieast'),'[^a-z]','','g');
  if folded ~ '(cadence|moderator|admin|official|supportteam|staffteam|fuck|fuk|shit|bitch|asshole|dickhead|cunt|nigg[ae]|faggot|killyourself|porn|nazi|whore|rapeist|rapist|slut|https|www)' or
    folded ~ '^(staff|support|system|dci|wgi|boa|everyone|owner|ass|dick|pussy|sex|hitler)$' then raise exception 'Name unavailable'; end if;
  insert into cadence_private.display_names(user_id,display_name) values(uid,clean)
   on conflict(user_id) do update set display_name=excluded.display_name,changed_at=now() returning * into p;
  update public.tour_clips set nickname=clean where author=uid;
  update public.tour_comments set nickname=clean where author=uid;
  update public.tour_members set nickname=clean where user_id=uid;
 end if;
 return jsonb_build_object('name',p.display_name,'next_change',p.changed_at+interval '30 days','editable',p.changed_at is null or p.changed_at+interval '30 days'<=now());
end $$;
create function public.display_profile(proposed text default null) returns jsonb language sql security invoker set search_path='' as $$
 select cadence_private.display_profile(proposed) $$;
revoke all on function public.display_profile(text),cadence_private.display_profile(text) from public,anon;
grant execute on function public.display_profile(text),cadence_private.display_profile(text) to authenticated;

create function cadence_private.stamp_profile() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
 if tg_table_name='tour_members' then uid:=new.user_id; else uid:=new.author; end if;
 if uid is null then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select display_name into new.nickname from cadence_private.display_names where user_id=uid;
 if new.nickname is null then raise exception 'Choose a display name in Settings before posting'; end if;
 return new;
end $$;
create trigger post_name before insert on public.tour_clips for each row execute function cadence_private.stamp_profile();
create trigger reply_name before insert on public.tour_comments for each row execute function cadence_private.stamp_profile();
create trigger group_name before insert on public.tour_members for each row execute function cadence_private.stamp_profile();

alter table public.tour_clips drop constraint tour_clips_kind_check,drop constraint private_music,
 add constraint tour_clips_kind_check check(kind in ('post','photo','video','announcement','audio','pdf')),
 add constraint private_music check(kind in ('post','photo','video') or group_id is not null);
alter policy starter_formats on public.tour_clips with check(kind in ('post','video','photo') or exists(select 1 from public.tour_groups g where g.id=group_id and g.owner_id is not null));
alter table public.tour_comments add column photo boolean not null default false,
 drop constraint tour_comments_body_check,add constraint tour_comments_body_check check(length(body)<=240 and (photo or length(trim(body))>=1));
grant insert(photo) on public.tour_comments to authenticated;

-- Re-encoded JPEGs, with private group checks inherited from the parent clip.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('cadence-photos','cadence-photos',false,2097152,array['image/jpeg']);
create function cadence_private.photo_access(path text,mode text) returns boolean
language plpgsql security definer set search_path='' as $$
declare writer uuid; room uuid; parent uuid;
begin
 if auth.uid() is null then return false;end if;
 select c.author,c.group_id,c.author into writer,room,parent from public.tour_clips c where c.id::text=path and c.kind='photo' and not c.hidden;
 if not found then
  select r.author,c.group_id,c.author into writer,room,parent from public.tour_comments r join public.tour_clips c on c.id=r.clip_id where r.id::text=path and r.photo and not c.hidden;
  if not found then return false;end if;
 end if;
 if room is not null and not cadence_private.member(room) then return false;end if;
 if mode='read' then return true;end if;
 if mode='delete' then return auth.uid()=writer or auth.uid()=parent or cadence_private.owns(room);end if;
 if mode<>'write' or writer is distinct from auth.uid() then return false;end if;
 perform pg_advisory_xact_lock(938252);
 return (select count(*) from storage.objects where bucket_id='cadence-photos')<80
 and (select count(*) from storage.objects where bucket_id='cadence-photos' and owner_id=auth.uid()::text)<16;
end $$;
revoke execute on function cadence_private.photo_access(text,text) from public,anon;
grant execute on function cadence_private.photo_access(text,text) to authenticated;
create policy photo_read on storage.objects for select to authenticated using(bucket_id='cadence-photos' and cadence_private.photo_access(name,'read'));
create policy photo_write on storage.objects for insert to authenticated with check(bucket_id='cadence-photos' and cadence_private.photo_access(name,'write'));
create policy photo_delete on storage.objects for delete to authenticated using(bucket_id='cadence-photos' and cadence_private.photo_access(name,'delete'));

update storage.buckets set file_size_limit=50000000 where id='cadence-clips';
create or replace function cadence_private.can_upload_clip(path text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(938251);
 return exists(select from public.tour_clips where id::text=path and kind='video' and not hidden and youtube is null and author=auth.uid() and (group_id is null or cadence_private.member(group_id)))
 and (select count(*) from storage.objects where bucket_id='cadence-clips')<13
 and (select count(*) from storage.objects where bucket_id='cadence-clips' and owner_id=auth.uid()::text)<4;
end $$;
create or replace function cadence_private.member_stream(room uuid,team text,ordering text,skip_rows integer,follows text[],category text,ensemble_type text)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean,kind text,comments bigint,ensemble text)
 language sql stable security definer set search_path='' as $$
 select c.id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 (select count(*) from public.tour_likes l where l.clip_id=c.id) as total,
 exists(select from public.tour_likes l where l.clip_id=c.id and l.user_id=auth.uid()),
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(room),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id),c.ensemble
 from public.tour_clips c where auth.uid() is not null and (ensemble_type='' or c.ensemble=ensemble_type or (ensemble_type in ('DCI','WGI') and c.ensemble like ensemble_type||' %')) and not c.hidden and c.group_id is not distinct from room
 and (room is null or cadence_private.member(room))
 and (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='photo' then 'cadence-photos' when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
 and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
 and (team='' or lower(c.corps)=lower(team))
 and (category='all' or category=c.kind or (category='music' and c.kind in ('pdf','audio')))
 and (ordering<>'following' or c.corps=any(follows))
 and (ordering<>'hot' or c.created_at>=now()-interval '30 days')
 order by case when ordering='hot' then (select count(*) from public.tour_likes l where l.clip_id=c.id) end desc,c.created_at desc,c.id
 limit 12 offset least(10000,greatest(0,skip_rows)) $$;
