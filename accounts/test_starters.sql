begin;
insert into auth.users(id) values('abdc0000-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub='abdc0000-0000-4000-8000-000000000001';
select public.display_profile('FixtureOwner');
do $$
declare g uuid; room_id uuid:='ca000000-0000-4000-8000-000000000001';
begin
 if exists(select 1 from public.tour_groups where id=room_id) then raise exception 'visible before joining';end if;
 insert into public.tour_groups(title) values('Private test') returning id into g;
 begin
 perform public.join_starter(g);raise exception 'private join allowed';
 exception when insufficient_privilege then null; end;
 perform public.join_starter(room_id);
 perform public.join_starter(room_id);
 if not exists(select 1 from public.member_stream(room_id,'','new',0,'{}','all','') where nickname='Cadence') then raise exception 'missing post';end if;
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('Member','Band','Hello',room_id,'post');
 begin
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('Member','Band','Music',room_id,'pdf');
 raise exception 'open music upload allowed';
 exception when insufficient_privilege then null; end;
 delete from public.tour_members where group_id=room_id;
 if exists(select 1 from public.member_stream(room_id,'','new',0,'{}','all','')) then raise exception 'access after leaving';end if;
end $$;
set local role anon;
do $$ begin if has_function_privilege('public.join_starter(uuid)','execute') then raise exception 'guest can join';end if;end $$;
rollback;
