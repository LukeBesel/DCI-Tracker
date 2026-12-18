alter table public.tour_members add column coowner boolean not null default false check(not coowner or approved);
create function cadence_private.deputy(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.tour_members where group_id=g and user_id=auth.uid() and approved and coowner)
$$;
create policy co_roster on public.tour_members for select to authenticated using(cadence_private.deputy(group_id));
create policy co_approve on public.tour_members for update to authenticated
 using(cadence_private.deputy(group_id) and not coowner and not approved)
 with check(cadence_private.deputy(group_id) and not coowner and approved);
create policy co_remove on public.tour_members for delete to authenticated
 using(cadence_private.deputy(group_id) and not coowner);
create function cadence_private.set_coowner(room uuid,person uuid,enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.tour_members set coowner=enabled where group_id=room and user_id=person and approved and cadence_private.owns(room);
 if not found then raise exception 'Owner and approved member required' using errcode='42501';end if;
end $$;
create function public.set_coowner(room uuid,person uuid,enabled boolean) returns void
 language sql security invoker set search_path='' as $$select cadence_private.set_coowner(room,person,enabled)$$;

alter table public.tour_likes add column reaction text not null default 'heart'
 check(reaction in ('heart','clap','fire','wow','laugh','love'));
grant insert(reaction),update(reaction) on public.tour_likes to authenticated;
create policy switch_reaction on public.tour_likes for update to authenticated
 using(user_id=(select auth.uid()) and exists(select from public.tour_clips where id=clip_id));
create function cadence_private.reactions(ids uuid[]) returns table(id uuid,mine text,counts jsonb)
 language sql stable security definer set search_path='' as $$
 select x.clip_id,max(x.own),jsonb_object_agg(x.reaction,x.n) from (
 select l.clip_id,l.reaction,count(*) n,max(l.reaction) filter(where l.user_id=auth.uid()) own
 from public.tour_likes l join public.tour_clips c on c.id=l.clip_id
 where auth.uid() is not null and l.clip_id=any(ids[1:12]) and not c.hidden
 and (c.group_id is null or cadence_private.member(c.group_id))
 group by l.clip_id,l.reaction) x group by x.clip_id
$$;
create function public.reactions(ids uuid[]) returns table(id uuid,mine text,counts jsonb)
 language sql stable security invoker set search_path='' as $$select * from cadence_private.reactions(ids)$$;
create function public.shared_post(post_id uuid) returns table(id uuid,group_id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,can_delete boolean,kind text,comments bigint,ensemble text)
 language sql stable security invoker set search_path='' as $$
 select c.id,c.group_id,c.nickname,c.corps,c.caption,c.youtube,c.created_at,
 coalesce(c.author=auth.uid(),false) or cadence_private.owns(c.group_id),c.kind,
 (select count(*) from public.tour_comments t where t.clip_id=c.id),c.ensemble
 from public.tour_clips c where c.id=post_id and not c.hidden and
 (c.kind in ('post','announcement') or c.youtube is not null or exists(select from storage.objects o where o.bucket_id=case when c.kind='photo' then 'cadence-photos' when c.kind='video' then 'cadence-clips' else 'cadence-scores' end and o.name=c.id::text))
$$;
revoke execute on function cadence_private.deputy(uuid),cadence_private.set_coowner(uuid,uuid,boolean),public.set_coowner(uuid,uuid,boolean),cadence_private.reactions(uuid[]),public.reactions(uuid[]),public.shared_post(uuid) from public,anon;
grant execute on function cadence_private.deputy(uuid),cadence_private.set_coowner(uuid,uuid,boolean),public.set_coowner(uuid,uuid,boolean),cadence_private.reactions(uuid[]),public.reactions(uuid[]),public.shared_post(uuid) to authenticated;
