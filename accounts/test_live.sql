-- Isolated transactional fixture. No API calls or outgoing email.
begin;
insert into auth.users(id) values
('9f4a9918-60ea-4160-97e6-b7b30c2d0e01'),('9f4a9918-60ea-4160-97e6-b7b30c2d0e02');
insert into public.cadence_members(user_id,customer_id,status,expires_at) values
('9f4a9918-60ea-4160-97e6-b7b30c2d0e01','cus_fixture','active',now()+interval '1 day');
set local role authenticated;
set local request.jwt.claim.sub='9f4a9918-60ea-4160-97e6-b7b30c2d0e01';
insert into public.viewer_settings (preferences) values ('{"theme":"dark"}');
insert into public.cadence_plans (shows) values ('[]');
do $rev$
declare previous uuid;
begin
 select revision into previous from public.cadence_plans;
 update public.cadence_plans set shows='[{}]' where revision=previous;
 if not found then raise exception 'write failed'; end if;
 update public.cadence_plans set shows='[]' where revision=previous;
 if found then raise exception 'stale write'; end if;
end $rev$;
set local request.jwt.claim.sub='9f4a9918-60ea-4160-97e6-b7b30c2d0e02';
do $checks$
begin
 if exists(select 1 from public.viewer_settings) or exists(select 1 from public.cadence_plans)
   or exists(select 1 from public.cadence_members) then raise exception 'cross-account visibility'; end if;
 begin
   insert into public.cadence_plans (shows) values ('[]');
   raise exception 'expected membership check';
 exception when insufficient_privilege then null;
 end;
 begin
   update public.cadence_members set status='active';
   raise exception 'expected billing write denial';
 exception when insufficient_privilege then null;
 end;
end $checks$;
select 'account isolation and entitlement checks passed' as result;
rollback;
