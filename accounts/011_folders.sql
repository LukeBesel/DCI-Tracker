create table public.tour_folders(
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.tour_groups on delete cascade,
 creator uuid default auth.uid() references auth.users on delete set null,
 title text not null check(title=btrim(title) and length(title) between 1 and 60 and title !~ '[[:cntrl:]]'),
 unique(id,group_id)
);
create unique index folder_name on public.tour_folders(group_id,lower(title));
create index folder_creator on public.tour_folders(creator);
alter table public.tour_folders enable row level security;
revoke all on public.tour_folders from public,anon,authenticated;
grant select,insert(group_id,title),update(title),delete on public.tour_folders to authenticated;
create policy browse on public.tour_folders for select to authenticated using(cadence_private.member(group_id));
create policy organize on public.tour_folders for insert to authenticated with check(
 creator=(select auth.uid()) and cadence_private.member(group_id)
 and exists(select from public.tour_groups g where g.id=group_id and g.owner_id is not null));
create policy rename on public.tour_folders for update to authenticated using(
 cadence_private.member(group_id) and (creator=(select auth.uid()) or cadence_private.owns(group_id)));
create policy remove_empty on public.tour_folders for delete to authenticated using(
 cadence_private.member(group_id) and (creator=(select auth.uid()) or cadence_private.owns(group_id)));

alter table public.tour_clips add column folder_id uuid,
 add foreign key(folder_id,group_id) references public.tour_folders(id,group_id),
 add check(folder_id is null or (group_id is not null and kind in ('pdf','audio')));
create index clip_folder on public.tour_clips(folder_id,group_id) where folder_id is not null;
grant insert(folder_id),update(folder_id) on public.tour_clips to authenticated;
create policy file_move on public.tour_clips for update to authenticated using(
 not hidden and kind in ('pdf','audio') and cadence_private.member(group_id)
 and (author=(select auth.uid()) or cadence_private.owns(group_id)));

create function public.group_library(room uuid) returns table(
 id uuid, folder_id uuid, caption text, nickname text, kind text, can_move boolean
) language sql stable security invoker set search_path='' as $$
 select c.id,c.folder_id,c.caption,c.nickname,c.kind,c.author=auth.uid() or cadence_private.owns(room)
 from public.tour_clips c join storage.objects o on o.name=c.id::text and o.bucket_id='cadence-scores'
 where c.group_id=room and cadence_private.member(room) and c.kind in ('pdf','audio') and not c.hidden
 order by c.created_at desc
$$;
revoke all on function public.group_library(uuid) from public,anon;
grant execute on function public.group_library(uuid) to authenticated;
