-- Limit the artist-account registration RPC to authenticated members,
-- and prevent object-shadowing through the function search_path.
-- The function already derives user_id from auth.uid(); callers cannot choose another owner.

alter function public.rp_music_register_account(text, text, text)
  set search_path = '';

revoke execute on function public.rp_music_register_account(text, text, text)
  from public, anon;

grant execute on function public.rp_music_register_account(text, text, text)
  to authenticated, service_role;
