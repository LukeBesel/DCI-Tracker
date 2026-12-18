-- Local disposable database only. Never enable the pilot in production for testing.
begin;
insert into auth.users(id) values ('babc0000-0000-4000-8000-000000000101');
update cadence_private.media_settings set direct_video=true;
set local role authenticated;
set local request.jwt.claim.sub='babc0000-0000-4000-8000-000000000101';
select public.display_profile('PhotoTester');
do $$
declare v uuid;
begin
 if not public.video_uploads_enabled() then raise exception 'pilot unavailable';end if;
 insert into public.tour_clips(corps,caption,kind) values('Test','pilot','video') returning id into v;
 insert into storage.objects(bucket_id,name) values('cadence-clips',v::text);
 begin
  update cadence_private.media_settings set direct_video=false;
  raise exception 'member modified gate';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
update cadence_private.media_settings set direct_video=false;
set local role authenticated;
do $$
declare v uuid;
begin
 select id into strict v from public.tour_clips where author=auth.uid() and kind='video';
 if public.video_uploads_enabled() or cadence_private.can_upload_clip(v::text) then raise exception 'gate open';end if;
 begin
  insert into storage.objects(bucket_id,name) values('cadence-clips',v::text);
  raise exception 'video accepted after pause';
 exception when insufficient_privilege then null;end;
 insert into public.tour_clips(corps,caption,kind) values('Test','preview','photo') returning id into v;
 insert into storage.objects(bucket_id,name) values('cadence-photos',v::text);
end $$;
rollback;
