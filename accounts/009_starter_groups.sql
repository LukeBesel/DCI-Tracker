-- Cadence editorial rows have no human owner. Member inserts still require auth.uid()
-- through RLS and cannot specify owner_id, author or id.
alter table public.tour_groups alter column owner_id drop not null,
 add constraint curated_groups check (owner_id is not null or id in
 ('ca000000-0000-4000-8000-000000000001','ca000000-0000-4000-8000-000000000002',
  'ca000000-0000-4000-8000-000000000003','ca000000-0000-4000-8000-000000000004'));
alter table public.tour_clips alter column author drop not null,
 add constraint editorial_posts check (author is not null or (kind='post' and nickname='Cadence' and corps='Cadence'));
insert into public.tour_groups(id,title,owner_id) values
 ('ca000000-0000-4000-8000-000000000001','DCI Tour Talk',null),
 ('ca000000-0000-4000-8000-000000000002','BOA Band Room',null),
 ('ca000000-0000-4000-8000-000000000003','WGI After Hours',null),
 ('ca000000-0000-4000-8000-000000000004','Rookie Corner',null);

create function cadence_private.join_starter(room uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.tour_groups where id=room and owner_id is null)
 then raise exception 'Open group required' using errcode='42501'; end if;
 insert into public.tour_members(group_id,user_id,nickname,approved)
 values(room,auth.uid(),'Member',true) on conflict do nothing;
end $$;
create function public.join_starter(room uuid) returns void
language sql security invoker set search_path='' as $$
 select cadence_private.join_starter(room) $$;
revoke execute on function public.join_starter(uuid),cadence_private.join_starter(uuid) from public,anon;
grant execute on function public.join_starter(uuid),cadence_private.join_starter(uuid) to authenticated;

-- Files and owner notices belong only in invite-only groups.
create policy starter_formats on public.tour_clips as restrictive for insert to authenticated
 with check(kind in ('post','video') or exists(select 1 from public.tour_groups g where g.id=group_id and g.owner_id is not null));

insert into public.tour_clips(id,author,nickname,corps,kind,caption) values
 ('cb000000-0000-4000-8000-000000000001',null,'Cadence','Cadence','post','Welcome to Cadence! We’re opening Community for fans and performers across DCI, BOA and WGI. What’s the first show you remember seeing live?'),
 ('cb000000-0000-4000-8000-000000000002',null,'Cadence','Cadence','post','Help shape Cadence. What would make the app more useful on show day? Leave a suggestion below, or tap Groups to meet people who follow your circuit.');
insert into public.tour_clips(id,author,nickname,corps,kind,group_id,caption)
 select ('cb000000-0000-4000-8000-00000000000'||(right(id::text,1)::int+2)::text)::uuid,null,'Cadence','Cadence','post',id,
 case right(id::text,1)
 when '1' then 'Which two corps would you drive all night to see at the same show?'
 when '2' then 'What makes a great regional for your band? Share a favorite memory from the field or the stands.'
 when '3' then 'Guard, percussion or winds? Tell us about a moment that made the whole gym go quiet.'
 else 'First season? Ask a question here. Veterans, what’s one thing you wish someone had told you before your first rehearsal?' end
 from public.tour_groups where owner_id is null;
