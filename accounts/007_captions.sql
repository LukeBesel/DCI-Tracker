-- No public policies. Only the verified Edge Function uses service-role reads.
insert into storage.buckets (id,name,public,allowed_mime_types)
values ('cadence-captions','cadence-captions',false,array['application/json'])
on conflict (id) do update set public=false;
