-- Keep the existing private bucket and policies; add only reviewed audio/video formats.
update storage.buckets
set allowed_mime_types = array(
  select distinct mime from unnest(allowed_mime_types || array['audio/webm','audio/mp4','audio/mpeg','audio/wav','video/mp4','video/webm']) as mime
)
where id='rp-ai-private' and public=false and allowed_mime_types is not null;
