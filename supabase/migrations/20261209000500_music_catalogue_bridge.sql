-- Bridge approved multi-track Music ID projects into the existing published streaming catalogue.
alter table public.releases alter column submission_id drop not null;
alter table public.releases add column if not exists music_project_id uuid references public.rp_music_projects(id) on delete set null;
alter table public.releases add column if not exists upc text;
alter table public.releases add column if not exists label_name text;
alter table public.releases add column if not exists copyright_line text;
alter table public.tracks add column if not exists isrc text;

create unique index if not exists releases_music_project_id_unique
on public.releases(music_project_id) where music_project_id is not null;

create unique index if not exists releases_upc_unique
on public.releases(upc) where upc is not null and btrim(upc) <> '';

alter table public.releases
  add constraint releases_upc_format_check
  check (upc is null or upc ~ '^[0-9]{12,13}$');

alter table public.tracks
  add constraint tracks_isrc_format_check
  check (isrc is null or isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$');

