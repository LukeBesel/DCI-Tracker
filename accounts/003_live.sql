-- Separate entitlements. A test payment can never grant live access.
create table public.cadence_members (
 user_id uuid primary key references auth.users(id) on delete restrict,
 customer_id text unique not null, subscription_id text unique,
 status text not null default 'none',expires_at timestamptz,
 cancel_at_period_end boolean not null default false,checked_at timestamptz not null default now()
);
create table public.cadence_plans(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 shows jsonb not null default '[]' check (jsonb_typeof(shows)='array' and pg_column_size(shows)<131072),
 revision uuid not null default gen_random_uuid()
);
alter table public.cadence_members enable row level security;
alter table public.cadence_plans enable row level security;
revoke all on public.cadence_members,public.cadence_plans from public,anon,authenticated;
grant select on public.cadence_members to authenticated;
grant select,insert,update on public.cadence_members to service_role;
grant select,insert,update,delete on public.cadence_plans to authenticated;
create trigger plan_revision before insert or update on public.cadence_plans
for each row execute function public.season_revision();
create policy membership on public.cadence_members for select to authenticated using(user_id=(select auth.uid()));
create policy export on public.cadence_plans for select to authenticated using(user_id=(select auth.uid()));
create policy removal on public.cadence_plans for delete to authenticated using(user_id=(select auth.uid()));
create policy add_plan on public.cadence_plans for insert to authenticated with check(
 user_id=(select auth.uid()) and (select exists(select 1 from public.cadence_members where user_id=(select auth.uid()) and status='active' and expires_at>now())));
create policy edit_plan on public.cadence_plans for update to authenticated using(user_id=(select auth.uid())) with check(
 user_id=(select auth.uid()) and (select exists(select 1 from public.cadence_members where user_id=(select auth.uid()) and status='active' and expires_at>now())));
