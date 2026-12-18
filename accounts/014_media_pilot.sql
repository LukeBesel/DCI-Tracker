-- Server-controlled pilot. No client can toggle the feature.
create table cadence_private.media_settings (
 singleton boolean primary key default true check (singleton),
 direct_video boolean not null default false
);
alter table cadence_private.media_settings enable row level security;
revoke all on cadence_private.media_settings from public,anon,authenticated;
insert into cadence_private.media_settings default values;

create function cadence_private.video_uploads_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from cadence_private.media_settings where direct_video and singleton);
$$;
create function public.video_uploads_enabled() returns boolean
language sql stable security invoker set search_path='' as $$
 select cadence_private.video_uploads_enabled();
$$;
revoke execute on function cadence_private.video_uploads_enabled(),public.video_uploads_enabled() from public,anon;
grant execute on function cadence_private.video_uploads_enabled(),public.video_uploads_enabled() to authenticated;

create policy direct_video_gate on public.tour_clips as restrictive for insert to authenticated
 with check (kind <> 'video' or youtube is not null or (select cadence_private.video_uploads_enabled()));

-- Max reserved storage: 80 x 6 MiB photos, 16 x 10 MiB files, 5 x 50 MB videos.
update storage.buckets set file_size_limit=6291456 where id='cadence-photos';
create or replace function cadence_private.can_upload_clip(path text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not cadence_private.video_uploads_enabled() or auth.uid() is null then return false; end if;
 perform pg_advisory_xact_lock(938251);
 return exists(select from public.tour_clips where id::text=path and kind='video' and not hidden and youtube is null and author=auth.uid() and (group_id is null or cadence_private.member(group_id)))
 and (select count(*) from storage.objects where bucket_id='cadence-clips')<5
 and (select count(*) from storage.objects where bucket_id='cadence-clips' and owner_id=auth.uid()::text)<2;
end $$;
