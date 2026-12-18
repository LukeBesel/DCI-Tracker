-- Event tags inherit the post's read policies, including private group membership.
alter table public.tour_clips
 add column show_tag text check (length(show_tag) between 1 and 220 and show_tag !~ '[[:cntrl:]]'),
 drop constraint tour_clips_caption_check,
 add constraint tour_clips_caption_check check (length(caption)<=240 and (kind='photo' or length(trim(caption))>0));
grant insert(show_tag),select(show_tag) on public.tour_clips to authenticated;
