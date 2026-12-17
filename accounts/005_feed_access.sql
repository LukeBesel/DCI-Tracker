-- Keep privileged functions outside the exposed API schema. Only the
-- narrow, explicitly granted entry points below are visible to PostgREST.
alter function public.tour_feed(uuid,text,boolean,integer) set schema cadence_private;
alter function public.request_tour_group(uuid,text) set schema cadence_private;
create function public.tour_feed(room uuid default null,team text default '',popular boolean default false,skip_rows integer default 0)
 returns table(id uuid,nickname text,corps text,caption text,youtube text,posted timestamptz,likes bigint,liked boolean,can_delete boolean)
 language sql stable security invoker set search_path='' as $$
 select * from cadence_private.tour_feed(room,team,popular,skip_rows)
$$;
create function public.request_tour_group(code uuid,alias_name text) returns void
 language sql security invoker set search_path='' as $$
 select cadence_private.request_tour_group(code,alias_name)
$$;
revoke execute on function public.tour_feed from public;
grant execute on function public.tour_feed to anon,authenticated;
revoke execute on function public.request_tour_group from public,anon;
grant execute on function public.request_tour_group to authenticated;
