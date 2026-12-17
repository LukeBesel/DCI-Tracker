-- Standalone accounts project only. No relay keys, polling or source access.
create table public.viewer_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences)='object' and pg_column_size(preferences)<32768)
);
create table public.season_plans (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  shows jsonb not null default '[]'::jsonb check (jsonb_typeof(shows)='array' and pg_column_size(shows)<131072)
);
create table public.plus_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text unique,
  subscription_id text unique,
  status text not null default 'none',
  expires_at timestamptz,
  cancel_at_period_end boolean not null default false,
  checked_at timestamptz not null default now()
);
alter table public.viewer_settings enable row level security;
alter table public.season_plans enable row level security;
alter table public.plus_accounts enable row level security;
revoke all on public.viewer_settings,public.season_plans,public.plus_accounts from public,anon,authenticated;
grant select, insert, update, delete on public.viewer_settings,public.season_plans to authenticated;
grant select on public.plus_accounts to authenticated;
grant select,insert,update,delete on public.plus_accounts to service_role;

create policy own_preferences on public.viewer_settings for all to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy own_status on public.plus_accounts for select to authenticated
  using (user_id=(select auth.uid()));
-- Let former members export or remove their own records after expiry.
create policy own_export on public.season_plans for select to authenticated
  using (user_id=(select auth.uid()));
create policy own_removal on public.season_plans for delete to authenticated
  using (user_id=(select auth.uid()));
create policy plus_create on public.season_plans for insert to authenticated
  with check (user_id=(select auth.uid()) and (select exists (
    select 1 from public.plus_accounts where user_id=(select auth.uid()) and status='active' and expires_at>now()
  )));
create policy plus_edit on public.season_plans for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and (select exists (
    select 1 from public.plus_accounts where user_id=(select auth.uid()) and status='active' and expires_at>now()
  )));
