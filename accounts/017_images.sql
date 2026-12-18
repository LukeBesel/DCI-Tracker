insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('cadence-portraits','cadence-portraits',false,196608,array['image/jpeg']),
 ('cadence-previews','cadence-previews',false,262144,array['image/jpeg']);
-- Keep a reserve for reports. Count limits remain in force. Use the upper bound
-- for the pending upload even if Storage hasn't populated its metadata yet.
create function cadence_private.media_room(bucket text) returns boolean language plpgsql security definer set search_path='' as $$
declare cap bigint;
begin
 perform pg_advisory_xact_lock(938252);
 select file_size_limit into cap from storage.buckets where id=bucket;
 return cap is not null and (select coalesce(sum(coalesce((o.metadata->>'size')::bigint,b.file_size_limit,0)),0) from storage.objects o join storage.buckets b on b.id=o.bucket_id)+cap<=850000000;
end $$;
create function cadence_private.portrait(path text,writing boolean) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from cadence_private.display_names d where d.profile_id::text=path and
 (d.user_id=auth.uid() or (not writing and cadence_private.allowed(d.user_id,true))))
$$;
create policy photo_budget on storage.objects as restrictive for insert to authenticated with check
 (bucket_id not in ('cadence-photos','cadence-scores','cadence-clips','cadence-portraits','cadence-previews') or cadence_private.media_room(bucket_id));
create policy avatar_get on storage.objects for select to authenticated using(bucket_id='cadence-portraits' and cadence_private.portrait(name,false));
create policy avatar_add on storage.objects for insert to authenticated with check(bucket_id='cadence-portraits' and cadence_private.portrait(name,true));
create policy avatar_replace on storage.objects for update to authenticated using(bucket_id='cadence-portraits' and cadence_private.portrait(name,true))
 with check(bucket_id='cadence-portraits' and cadence_private.portrait(name,true) and cadence_private.media_room(bucket_id));
create policy avatar_remove on storage.objects for delete to authenticated using(bucket_id='cadence-portraits' and cadence_private.portrait(name,true));
create policy preview_get on storage.objects for select to authenticated using(bucket_id='cadence-previews' and cadence_private.photo_access(name,'read'));
create function cadence_private.preview_owned(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from storage.objects o where o.bucket_id='cadence-photos' and o.name=path and o.owner_id=auth.uid()::text)
 and cadence_private.photo_access(path,'read')
$$;
create policy preview_upload on storage.objects for insert to authenticated with check(bucket_id='cadence-previews' and cadence_private.preview_owned(name));
create policy preview_remove on storage.objects for delete to authenticated using(bucket_id='cadence-previews' and cadence_private.photo_access(name,'delete'));
create function cadence_private.image_info(item uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('photo',(select d.profile_id from cadence_private.display_names d where d.user_id=c.author and cadence_private.allowed(c.author,true) and exists(select from storage.objects o where o.bucket_id='cadence-portraits' and o.name=d.profile_id::text)),
 'saved',exists(select from cadence_private.saved s where viewer=auth.uid() and s.post=item),
 'preview',exists(select from storage.objects o where o.bucket_id='cadence-previews' and o.name=c.id::text))
 from public.tour_clips c where c.id=item and not c.hidden and cadence_private.allowed(c.author,c.group_id is null)
 and (c.group_id is null or cadence_private.member(c.group_id)) and cadence_private.unreported(c.id)
$$;
create or replace function public.post_people(ids uuid[]) returns table(post_id uuid,person uuid,photo text,saved boolean,preview boolean)
language sql stable security invoker set search_path='' as $$
 with who as materialized (select c.id,cadence_private.image_info(c.id) info from public.tour_clips c where c.id=any(ids[1:12]))
 select id,cadence_private.byline(id,false),info->>'photo',(info->>'saved')::boolean,(info->>'preview')::boolean from who
$$;
revoke execute on function cadence_private.portrait,cadence_private.media_room,cadence_private.preview_owned,cadence_private.image_info from public,anon;
grant execute on function cadence_private.portrait,cadence_private.media_room,cadence_private.preview_owned,cadence_private.image_info to authenticated;
