begin;
insert into auth.users(id) values ('aebc0000-0000-4000-8000-000000000001'),('aebc0000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='aebc0000-0000-4000-8000-000000000001';
select public.display_profile('Test Artist');
select public.edit_card('{"handle":"mello88","instruments":["Mello","Horn"],"private":true,"history":[{"name":"Example","start":"2026","visibility":"followers"},{"name":"Hidden","start":"2025","visibility":"me"}]}');
do $$
declare p uuid; other uuid; v uuid;
begin
 p:=(public.public_profile(null)->>'id')::uuid;
 insert into public.tour_clips(corps,caption,kind) values('Test','Sunset','photo') returning id into v;
 insert into storage.objects(bucket_id,name) values('cadence-photos',v::text),('cadence-portraits',p::text);
 insert into storage.objects(bucket_id,name) values('cadence-previews',v::text);
 perform set_config('request.jwt.claim.sub','aebc0000-0000-4000-8000-000000000002',true);
 perform public.display_profile('Test Player');
 other:=(public.public_profile(null)->>'id')::uuid;
 if not exists(select from public.find_people('@mello88')) or exists(select from public.find_people('Example')) then raise exception 'bad search';end if;
 perform public.connect_member('follow',p);
 if exists(select from public.shared_post(v)) or exists(select from storage.objects where name in (p::text,v::text)) or
 exists(select from public.member_stream(null,'','new',0,'{}','all','') where id=v) or jsonb_array_length(public.public_profile(p)->'history')>0 then raise exception 'private leak';end if;
 perform set_config('request.jwt.claim.sub','aebc0000-0000-4000-8000-000000000001',true);
 if jsonb_array_length(public.activity())<>1 then raise exception 'activity';end if;
 perform public.connect_member('accept',other);
 perform set_config('request.jwt.claim.sub','aebc0000-0000-4000-8000-000000000002',true);
 perform public.connect_member('save',v);
 if not exists(select from public.post_people(array[v]) where saved and preview and photo=p::text) or jsonb_array_length(public.public_profile(p)->'history')<>1 or not exists(select from public.member_stream(null,'','following',0,'{}','all','') where id=v) then raise exception 'follower access failed';end if;
 perform public.connect_member('block',p);
 if public.public_profile(p) is not null or jsonb_array_length(public.my_network()->'saved')>0 or exists(select from storage.objects where name=v::text) then raise exception 'block failed';end if;
end $$;
rollback;
