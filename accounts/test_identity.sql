begin;
insert into auth.users(id) values ('babc0000-0000-4000-8000-000000000001'),('babc0000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='babc0000-0000-4000-8000-000000000001';
do $$
declare g uuid; v uuid; r uuid; candidate text;
begin
 foreach candidate in array array['Cadence','f.u.c.k','Admin','a'] loop
  begin perform public.display_profile(candidate); raise exception 'accepted';
  exception when raise_exception then if sqlerrm='accepted' then raise;end if;end;
 end loop;
 perform public.display_profile('TestDrummer01');
 begin perform public.display_profile('Other01');raise exception 'cooldown missing';
 exception when raise_exception then if sqlerrm not like 'Wait 30%' then raise;end if;end;
 insert into public.tour_groups(title) values('Fixture') returning id into g;
 insert into public.tour_clips(nickname,corps,caption,group_id,kind) values('Fake','Band','Test',g,'photo') returning id into v;
 insert into public.tour_comments(clip_id,body,photo) values(v,'',true) returning id into r;
 if not exists(select from public.tour_clips where id=v and nickname='TestDrummer01') or
 not exists(select from public.tour_comments where id=r and nickname='TestDrummer01') then raise exception 'spoofed'; end if;
 if not cadence_private.photo_access(v::text,'write') or not cadence_private.photo_access(r::text,'read') then raise exception 'blocked owner';end if;
 perform set_config('request.jwt.claim.sub','babc0000-0000-4000-8000-000000000002',true);
 begin perform public.display_profile('testdrummer01');raise exception 'duplicate';exception when unique_violation then null;end;
 if cadence_private.photo_access(v::text,'read') or cadence_private.photo_access(r::text,'write') then raise exception 'outsider';end if;
end $$;
reset role;
set local role anon;
do $$ begin if has_function_privilege('public.display_profile(text)','execute') then raise exception 'guest access';end if;end $$;
rollback;
