begin;
insert into auth.users(id) values ('baa10000-0000-4000-8000-000000000001'),('baa10000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='baa10000-0000-4000-8000-000000000001';
select public.display_profile('FixtureOwner');
do $$
declare g uuid;code uuid;v uuid;f uuid;
begin
 insert into public.tour_groups(title) values ('Fixture') returning id,invite into g,code;
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('owner','Example','call time',g,'announcement') returning id into v;
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('owner','Example','score',g,'pdf') returning id into f;
 if not cadence_private.music_upload(f::text) then raise exception 'blocked owner';end if;
 perform set_config('request.jwt.claim.sub','baa10000-0000-4000-8000-000000000002',true);
 perform public.display_profile('FixtureGuest');
 if exists(select from public.tour_inbox()) or exists(select from public.tour_stream(g,'','new',0,'{}','all')) or cadence_private.music_upload(f::text) then raise exception 'outsider';end if;
 perform public.request_tour_group(code,'requester');
 perform set_config('request.jwt.claim.sub','baa10000-0000-4000-8000-000000000001',true);
 update public.tour_members set approved=true where group_id=g;
 perform set_config('request.jwt.claim.sub','baa10000-0000-4000-8000-000000000002',true);
 if not exists(select from public.tour_inbox() where group_id=g) then raise exception 'inbox';end if;
 begin
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('member','Example','bad',g,'announcement');
 raise exception 'member spoof';exception when insufficient_privilege then null;end;
 insert into public.tour_comments(clip_id,nickname,body) values(v,'member','reply');
 if not exists(select from public.tour_stream(g,'Example','following',0,array['Example'],'announcement') where comments=1) then raise exception 'reply count';end if;
 delete from public.tour_members where group_id=g;
 if exists(select from public.tour_comments where clip_id=v) or exists(select from public.tour_inbox()) then raise exception 'removed member';end if;
end $$;
reset role;
set local role anon;
do $$ begin
 if has_function_privilege('public.tour_feed(uuid,text,boolean,integer)','execute')
 or has_function_privilege('public.tour_stream(uuid,text,text,integer,text[],text)','execute')
 or has_function_privilege('public.member_stream(uuid,text,text,integer,text[],text,text)','execute')
 then raise exception 'anonymous access'; end if;
end $$;
rollback;
