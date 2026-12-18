# Community media

Migration 014 starts with direct video uploads off. Members can share YouTube links. Anyone with a YouTube link may be able to watch it outside the group, depending on the video's visibility. Existing private clips retain their access checks. Photos in posts and replies share the same limits. Keep group documents and audio in Files.

Photos accept JPEG, PNG or WebP up to 40 MB. The browser renders an oriented JPEG without original EXIF, with a maximum long edge of 3840 pixels and a 6 MiB output budget. The preview uses the prepared upload. Existing quota checks allow 16 photos per account and 80 overall. No conversion service or additional credentials are required.

## Video pilot, disabled by default

The authenticated app checks the video_uploads_enabled RPC when Community opens. Only a literal true enables the file picker. Old clients are covered by the restrictive post policy and the storage policy. Uploads use an authenticated POST to the private cadence-clips bucket with the post ID as the object name. A failed transfer triggers post cleanup. The member feed checks that a clip exists. Play requests a 15-minute signed URL. A removed member cannot obtain another URL, but an issued link can work until expiry.

The pilot allows two clips per account and five across Cadence. With all media caps filled, 80 photos, 16 group files and five videos reserve about 921 MB total before other storage. Review actual free capacity and monthly bandwidth before a pilot. One hundred uncached plays at 50 MB can exhaust the shared 5 GB uncached allowance. Do not automatically raise quotas.

Before activation, test on a separate project with consenting testers. Verify upload, interrupted upload cleanup, playback on iOS and Android, group removal, signed URL expiry, reporting and deletion. Run test_media.sql only in a disposable database. Set CAD_CLIP to a playable WebM of up to 600 seconds to include the successful mock upload in tests/qa/identity.js. Confirm a longer clip fails. The browser checks duration. Storage limits MIME type and bytes. Neither verifies actual codec or duration server-side. Before wider release, add server-side validation, abuse controls, moderation and a streaming budget. This pilot serves original files without adaptive streaming or transcoding.

An administrator can change the single row in cadence_private.media_settings using the Supabase SQL editor. Set direct_video to true only for an approved pilot. Reopen Community after a change. To pause new uploads immediately, run:

```sql
update cadence_private.media_settings set direct_video=false where singleton;
select public.video_uploads_enabled();
```

Pausing leaves existing clips, links, photos and subscriptions intact.
