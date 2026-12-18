begin;
insert into auth.users(id) values ('aaa10000-0000-4000-8000-000000000001'),('aaa10000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='aaa10000-0000-4000-8000-000000000001';
select public.display_profile('FixtureOwner');
do $$
declare g uuid;code uuid;v uuid;
begin
 insert into public.tour_groups(title) values ('QA group') returning id,invite into g,code;
 insert into public.tour_clips(nickname,corps,caption,group_id,youtube) values('tester','Test','private',g,'aaaaaaaaaaa') returning id into v;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000002',true);
 perform public.display_profile('FixtureGuest');
 perform public.request_tour_group(code,'requester');
 update public.tour_members set approved=true where group_id=g;
 if found or exists(select from public.tour_feed(g)) or exists(select from public.tour_clips where id=v) then raise exception 'pending access';end if;
 begin
  insert into public.tour_clips(nickname,corps,caption,group_id,youtube) values('tester','Test','private',g,'aaaaaaaaaaa');
  raise exception 'unauthorized upload';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000001',true);
 update public.tour_members set approved=true where group_id=g;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000002',true);
 insert into public.tour_likes(clip_id) values(v);
 if not exists(select from public.tour_feed(g,'Test',true) where likes=1 and liked) or exists(select from public.tour_feed() where id=v) then raise exception 'feed isolation';end if;
 if public.video_uploads_enabled() then raise exception 'video gate open';end if;
 begin
  insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('tester','Test','uploaded',g,'video');
  raise exception 'direct upload allowed';
 exception when insufficient_privilege then null;end;
 delete from public.tour_members where group_id=g;
 if exists(select from public.tour_feed(g)) or cadence_private.can_view_clip(v::text) then raise exception 'removed member';end if;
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
