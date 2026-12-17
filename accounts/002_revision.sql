alter table public.season_plans add column revision uuid not null default gen_random_uuid();
create function public.season_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end
$$;
revoke execute on function public.season_revision() from public, anon, authenticated;
create trigger set_plan_revision before insert or update on public.season_plans
for each row execute function public.season_revision();
