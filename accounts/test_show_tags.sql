begin;
insert into auth.users(id) values ('babc0000-0000-4000-8000-000000000301'),('babc0000-0000-4000-8000-000000000302');
set local role authenticated;
set local request.jwt.claim.sub='babc0000-0000-4000-8000-000000000301';
select public.display_profile('TagTester');
do $$
declare g uuid;v uuid;
begin
 insert into public.tour_groups(title) values ('Show tags') returning id into g;
 insert into public.tour_clips(corps,caption,kind,group_id,show_tag) values('Band','','photo',g,'BOA · Nationals') returning id into v;
 if not exists(select from public.tour_clips where id=v and show_tag='BOA · Nationals') then raise exception 'missing show';end if;
 begin
  insert into public.tour_clips(corps,caption,kind) values('Band','  ','post');
  raise exception 'empty text allowed';
 exception when check_violation then null;end;
 perform set_config('request.jwt.claim.sub','babc0000-0000-4000-8000-000000000302',true);
 if exists(select show_tag from public.tour_clips where id=v) then raise exception 'tag leaked';end if;
end $$;
rollback;
