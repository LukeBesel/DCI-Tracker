begin;
insert into auth.users(id) values ('aaa10000-0000-4000-8000-000000000001'),('aaa10000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='aaa10000-0000-4000-8000-000000000001';
select public.display_profile('FixtureOwner');
do $$
declare g uuid;code uuid;v uuid;f uuid;f2 uuid;
begin
 insert into public.tour_groups(title) values ('QA group') returning id,invite into g,code;
 insert into public.tour_folders(group_id,title) values(g,'Music') returning id into f;
 begin
  insert into public.tour_folders(group_id,title) values(g,'music');
  raise exception 'duplicate';
 exception when unique_violation then null;end;
 insert into public.tour_clips(corps,caption,group_id,kind,folder_id) values('Band','Sheet',g,'pdf',f) returning id into v;
 perform public.room_action(g,'about','Local ensemble');
 perform public.room_action(g,'rename',jsonb_build_object('title','Concert','id',v)::text);
 if not exists(select from public.tour_clips where id=v and caption='Concert') or jsonb_array_length(public.room_action(g,'members'))<>1 then raise exception 'room update';end if;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000002',true);
 perform public.display_profile('FixtureGuest');
 begin
  perform public.room_action(g,'members');
  raise exception 'roster leak';
 exception when others then if sqlerrm<>'Members only' then raise;end if;end;
 perform public.request_tour_group(code,'requester');
 if exists(select from public.tour_folders where id=f) then raise exception 'pending access';end if;
 begin
  insert into public.tour_folders(group_id,title) values(g,'Other');
  raise exception 'pending create';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000001',true);
 update public.tour_members set approved=true where group_id=g;
 perform set_config('request.jwt.claim.sub','aaa10000-0000-4000-8000-000000000002',true);
 if not exists(select from public.tour_folders where id=f) then raise exception 'member';end if;
 insert into public.tour_folders(group_id,title) values(g,'Practice') returning id into f2;
 update public.tour_clips set folder_id=f2 where id=v;
 if found then raise exception 'moved other file';end if;
 insert into public.tour_clips(corps,caption,group_id,kind) values('Band','Audio',g,'audio') returning id into v;
 update public.tour_clips set folder_id=f2 where id=v;
 if not found then raise exception 'own move denied';end if;
 begin delete from public.tour_folders where id=f2;raise exception 'nonempty';exception when foreign_key_violation then null;end;
 begin
  insert into public.tour_clips(corps,caption,group_id,kind,folder_id) values('Band','Sheet',null,'pdf',f);
  raise exception 'public leakage';
 exception when insufficient_privilege or check_violation then null;end;
 declare other_group uuid;begin
  insert into public.tour_groups(title) values ('Another') returning id into other_group;
  insert into public.tour_clips(corps,caption,group_id,kind,folder_id) values('Band','Sheet',other_group,'pdf',f);
  raise exception 'cross group';
 exception when foreign_key_violation then null;end;
 perform 1 from public.group_library(g);
 delete from public.tour_members where group_id=g;
 if exists(select from public.tour_folders where group_id=g) or exists(select from public.tour_clips where id=v) then raise exception 'removed member';end if;
end $$;
reset role;
set local role anon;
do $$ begin if has_function_privilege('public.group_library(uuid)','execute') or has_table_privilege('public.tour_folders','select') then raise exception 'guest';end if;end $$;
rollback;
