-- A separate public identifier keeps account IDs and login details out of search.
alter table cadence_private.display_names add column profile_id uuid not null default gen_random_uuid() unique;
create function cadence_private.find_people(term text) returns table(profile_id uuid,display_name text)
 language sql security definer stable set search_path='' as $$
 select p.profile_id,p.display_name from cadence_private.display_names p
 where auth.uid() is not null and length(trim(term)) between 2 and 32
 and strpos(lower(p.display_name),lower(trim(term)))>0
 order by (lower(p.display_name)=lower(trim(term))) desc,lower(p.display_name) limit 20
$$;
create function public.find_people(term text) returns table(profile_id uuid,display_name text)
 language sql stable security invoker set search_path='' as $$select * from cadence_private.find_people(term)$$;
create function cadence_private.public_profile(person uuid) returns jsonb
 language sql security definer stable set search_path='' as $$
 select jsonb_build_object('name',p.display_name,'posts',coalesce((
 select jsonb_agg(t order by t.created_at desc) from (
  select c.id,c.caption,c.created_at,c.kind,c.corps from public.tour_clips c
  where c.author=p.user_id and c.group_id is null and not c.hidden
  and (c.kind='post' or c.youtube is not null or exists(select from storage.objects o where
   o.bucket_id=case when c.kind='photo' then 'cadence-photos' else 'cadence-clips' end and o.name=c.id::text))
  and not exists(select from public.tour_reports r where r.clip_id=c.id and r.user_id=auth.uid())
  order by c.created_at desc limit 30
 ) t),'[]'::jsonb))
 from cadence_private.display_names p where p.profile_id=person and auth.uid() is not null
$$;
create function public.public_profile(person uuid) returns jsonb
 language sql stable security invoker set search_path='' as $$select cadence_private.public_profile(person)$$;
revoke execute on function public.find_people(text),cadence_private.find_people(text),public.public_profile(uuid),cadence_private.public_profile(uuid) from public,anon;
grant execute on function public.find_people(text),cadence_private.find_people(text),public.public_profile(uuid),cadence_private.public_profile(uuid) to authenticated;

create table public.reply_reports(
 reply_id uuid references public.tour_comments on delete cascade,
 reporter uuid default auth.uid() references auth.users on delete cascade,
 created_at timestamptz default now() not null,primary key(reply_id,reporter)
);
create index reply_reporter on public.reply_reports(reporter);
alter table public.reply_reports enable row level security;
revoke all on public.reply_reports from public,anon,authenticated;
grant insert(reply_id),select on public.reply_reports to authenticated;
create policy report_reply on public.reply_reports for insert to authenticated with check(
 reporter=(select auth.uid()) and exists(select from public.tour_comments c where c.id=reply_id and c.author<>auth.uid()));
create policy my_reports on public.reply_reports for select to authenticated using(reporter=(select auth.uid()));
create function cadence_private.reply_visible(rid uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select not exists(select from public.reply_reports where reply_id=rid and reporter=auth.uid())
$$;
revoke execute on function cadence_private.reply_visible(uuid) from public,anon;
grant execute on function cadence_private.reply_visible(uuid) to authenticated;
create policy hide_reported_reply on public.tour_comments as restrictive for select to authenticated using(cadence_private.reply_visible(id));
-- Direct post links also honor a member's report.
create function cadence_private.unreported(post_id uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select not exists(select from public.tour_reports r where r.clip_id=post_id and r.user_id=auth.uid())
$$;
revoke execute on function cadence_private.unreported(uuid) from public,anon;
grant execute on function cadence_private.unreported(uuid) to authenticated;
create policy hide_reported_clip on public.tour_clips as restrictive for select to authenticated using(cadence_private.unreported(id));
-- Resolve by immutable author, never by a legacy user-supplied byline.
create function cadence_private.byline(item uuid,is_reply boolean) returns uuid
 language sql stable security definer set search_path='' as $$
 select p.profile_id from public.tour_clips c
 left join public.tour_comments r on is_reply and r.clip_id=c.id and r.id=item
 join cadence_private.display_names p on p.user_id=case when is_reply then r.author else c.author end
 where (case when is_reply then r.id else c.id end)=item and auth.uid() is not null
 and not c.hidden and (c.group_id is null or cadence_private.member(c.group_id))
$$;
create function public.byline(item uuid,is_reply boolean) returns uuid language sql stable security invoker set search_path='' as $$
 select cadence_private.byline(item,is_reply)
$$;
revoke execute on function public.byline(uuid,boolean),cadence_private.byline(uuid,boolean) from public,anon;
grant execute on function public.byline(uuid,boolean),cadence_private.byline(uuid,boolean) to authenticated;
