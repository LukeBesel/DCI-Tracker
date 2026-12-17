-- Isolated transactional fixture. No API calls or outgoing email.
begin;
insert into auth.users(id) values
('9f4a9918-60ea-4160-97e6-b7b30c2d0e01'),('9f4a9918-60ea-4160-97e6-b7b30c2d0e02');
insert into public.plus_accounts(user_id,status,expires_at) values
('9f4a9918-60ea-4160-97e6-b7b30c2d0e01','active',now()+interval '1 day');
set local role authenticated;
set local request.jwt.claim.sub='9f4a9918-60ea-4160-97e6-b7b30c2d0e01';
insert into public.viewer_settings (preferences) values ('{"theme":"dark"}');
insert into public.season_plans (shows) values ('[]');
set local request.jwt.claim.sub='9f4a9918-60ea-4160-97e6-b7b30c2d0e02';
do $checks$
begin
 if exists(select 1 from public.viewer_settings) or exists(select 1 from public.season_plans)
   or exists(select 1 from public.plus_accounts) then raise exception 'cross-account visibility'; end if;
 begin
   insert into public.season_plans (shows) values ('[]');
   raise exception 'expected membership check';
 exception when insufficient_privilege then null;
 end;
 begin
   update public.plus_accounts set status='active';
   raise exception 'expected billing write denial';
 exception when insufficient_privilege then null;
 end;
end $checks$;
select 'account isolation and entitlement checks passed' as result;
rollback;
